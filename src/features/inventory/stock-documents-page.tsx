import { useCanReceiveStock, useInWarehouse } from '@/lib/auth/branches';
import { getRegion } from '@/lib/region';
import type { ColumnDef } from '@tanstack/react-table';
import { ClipboardList, Paperclip, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { StatusBadge } from '@/components/shared/status-badge';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DataTable } from '@/components/shared/data-table';
import { DateRangeFilter, FilterSelect } from '@/components/shared/list-filters';
import { PageHeader } from '@/components/shared/page-header';
import { RowActions } from '@/components/shared/row-actions';
import { Button } from '@/components/ui/button';
import { productsApi, suppliersApi } from '@redux/features/catalog';
import { useListState } from '@/hooks/use-list-state';
import { toastError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDate, formatMoney, formatQuantity } from '@/lib/format';
import {
  useRemoveStockDocument,
  useEditStoreReceiptMutation,
  useStockDocuments,
  type StockDocument,
  type StockKind,
  useGetStockOutReportQuery,
} from '@redux/features/inventory';
import { STOCK_DESTINATIONS, stockLineDetail, stockParty } from './constants';
import { STOCK_KINDS } from './stock-config';
import { StockDocumentSheet } from './stock-document-sheet';
import { TraceNumber } from '@/features/trace/trace-page';
import { StockEntrySheet } from './stock-entry-sheet';

function sameSlip(a: StockDocument, b: StockDocument) {
  return a.createdAt === b.createdAt && a.createdBy === b.createdBy;
}

const dateOrDash = (value: string | null | undefined) =>
  value ? (
    <span className="whitespace-nowrap">{formatDate(value)}</span>
  ) : (
    <span className="text-muted-foreground">—</span>
  );

type OutBatch = Extract<StockDocument, { batches: unknown }>['batches'][number];

const batchesOf = (doc: StockDocument): OutBatch[] => ('batches' in doc ? doc.batches : []);

function batchColumn(
  id: string,
  header: string,
  render: (b: OutBatch) => ReactNode,
  text: (b: OutBatch) => string,
  align?: 'right',
): ColumnDef<StockDocument, unknown> {
  return {
    id,
    header,
    accessorFn: (r) => batchesOf(r).map(text).join('; '),
    meta: align ? { align } : undefined,
    cell: ({ row }) => {
      const used = batchesOf(row.original);
      if (used.length === 0) return <span className="text-muted-foreground">—</span>;
      return (
        <div className="space-y-1 whitespace-nowrap tabular-nums">
          {used.map((b) => (
            <div key={b.batchNo}>{render(b)}</div>
          ))}
        </div>
      );
    },
  };
}

function isTransferIn(doc: StockDocument) {
  return 'transferOutId' in doc && Boolean(doc.transferOutId);
}

export function StockDocumentsPage({ kind }: { kind: StockKind }) {
  const config = STOCK_KINDS[kind];
  const navigate = useNavigate();
  const { can, me } = useAuth();
  const labEdits = kind === 'in' && me?.role === 'lab_officer';
  const list = useListState({ defaultSort: '-date' });
  const query = useStockDocuments(kind, list.query);
  const [remove] = useRemoveStockDocument(kind);
  const [editGrn] = useEditStoreReceiptMutation();
  const products = productsApi.useOptions();
  const parties = suppliersApi.useOptions({ type: config.partyType });
  const sentTo = useGetStockOutReportQuery({ page: 1, pageSize: 1 }, { skip: kind !== 'out' });
  const destinations = [
    ...new Set([
      ...(sentTo.data?.meta?.summary?.destinations ?? []).map((d) => d.name),
      ...STOCK_DESTINATIONS,
    ]),
  ].sort((a, b) => a.localeCompare(b));
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<StockDocument | null>(null);
  const [removing, setRemoving] = useState<StockDocument | null>(null);
  const canReceive = useCanReceiveStock();
  const inWarehouseView = useInWarehouse();
  const clinic = getRegion().clinic;
  const rows = query.data?.data ?? [];

  const printSlip = (row: StockDocument) => {
    const ids = rows.filter((r) => sameSlip(r, row)).map((r) => r.id);
    void navigate(`${config.printPath}?ids=${ids.join(',')}`);
  };

  const transferOf = (r: StockDocument) =>
    'transferNo' in r && r.transferNo ? { no: r.transferNo, received: Boolean(r.receivedAt) } : null;

  const receiptOf = (r: StockDocument) =>
    'grnNo' in r && r.grnNo
      ? { no: r.grnNo, status: r.receiptStatus ?? null, received: r.receivedQty ?? null }
      : null;

  const removingGrn = removing ? receiptOf(removing) : null;
  const labRemovalNeedsApproval = labEdits && removingGrn?.status === 'confirmed';

  const columns: ColumnDef<StockDocument, unknown>[] = [
    ...(kind === 'in' && inWarehouseView
      ? ([
          {
            id: 'grnNo',
            header: 'GRN',
            accessorFn: (r) => receiptOf(r)?.no ?? '',
            cell: ({ row }) => {
              const g = receiptOf(row.original);
              if (!g) return <span className="text-muted-foreground">—</span>;
              return (
                <div className="space-y-1 whitespace-nowrap">
                  <TraceNumber
                    number={g.no}
                    className="block font-mono text-xs font-medium text-primary hover:underline"
                  />
                  <StatusBadge tone={g.status === 'confirmed' ? 'success' : 'warning'}>
                    {g.status === 'confirmed'
                      ? g.received !== null && Number(g.received) < Number(row.original.qty)
                        ? `Received ${formatQuantity(g.received)}`
                        : 'Confirmed'
                      : 'Waiting for keeper'}
                  </StatusBadge>
                </div>
              );
            },
          },
        ] as ColumnDef<StockDocument, unknown>[])
      : []),
    ...(kind === 'out'
      ? ([
          {
            id: 'transferNo',
            header: 'Transfer no',
            accessorFn: (r) => transferOf(r)?.no ?? '',
            cell: ({ row }) => {
              const t = transferOf(row.original);
              if (!t) return <span className="text-muted-foreground">—</span>;
              return (
                <div className="space-y-1 whitespace-nowrap">
                  <TraceNumber
                    number={t.no}
                    className="block font-mono text-xs font-medium text-primary hover:underline"
                  />
                  <StatusBadge tone={t.received ? 'success' : 'warning'}>
                    {t.received ? 'Received' : 'On the way'}
                  </StatusBadge>
                </div>
              );
            },
          },
        ] as ColumnDef<StockDocument, unknown>[])
      : []),
    {
      id: 'date',
      header: 'Date',
      accessorKey: 'date',
      meta: { sortKey: 'date' },
      cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.date)}</span>,
    },
    {
      id: 'product',
      header: 'Product',
      accessorFn: (r) => r.product?.name ?? '',
      meta: { hideable: false },
      cell: ({ row }) => <span className="font-medium">{row.original.product?.name ?? '—'}</span>,
    },
    {
      id: 'qty',
      header: 'Quantity',
      accessorKey: 'qty',
      meta: { align: 'right' },
      cell: ({ row }) => formatQuantity(row.original.qty),
    },
    {
      id: 'detail',
      header: config.detailLabel,
      accessorFn: (r) => stockLineDetail(r) ?? '',
      cell: ({ row }) => {
        const detail = stockLineDetail(row.original);
        if (!detail) return <span className="text-muted-foreground">—</span>;
        const batchId = 'batchId' in row.original ? row.original.batchId : null;
        return batchId ? (
          <Link
            to={`/inventory/batches/${batchId}`}
            className="font-mono text-primary hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {detail}
          </Link>
        ) : (
          detail
        );
      },
    },
    ...(kind === 'in'
      ? ([
          {
            id: 'manufacturingDate',
            header: 'Mfg date',
            accessorFn: (r) => ('manufacturingDate' in r ? (r.manufacturingDate ?? '') : ''),
            cell: ({ row }) =>
              dateOrDash('manufacturingDate' in row.original ? row.original.manufacturingDate : null),
          },
          {
            id: 'expiryDate',
            header: 'Expiry',
            accessorFn: (r) => ('expiryDate' in r ? (r.expiryDate ?? '') : ''),
            cell: ({ row }) => dateOrDash('expiryDate' in row.original ? row.original.expiryDate : null),
          },
          {
            id: 'unitCost',
            header: 'Unit cost',
            accessorFn: (r) => ('unitCost' in r ? (r.unitCost ?? '') : ''),
            meta: { align: 'right' },
            cell: ({ row }) =>
              'unitCost' in row.original && row.original.unitCost ? (
                formatMoney(row.original.unitCost)
              ) : (
                <span className="text-muted-foreground">—</span>
              ),
          },
        ] satisfies ColumnDef<StockDocument, unknown>[])
      : ([
          batchColumn(
            'outBatch',
            'Batch',
            (b) => <span className="font-mono font-medium">{b.batchNo}</span>,
            (b) => b.batchNo,
          ),
          batchColumn(
            'outMfg',
            'Mfg date',
            (b) => (b.manufacturingDate ? formatDate(b.manufacturingDate) : '—'),
            (b) => b.manufacturingDate ?? '',
          ),
          batchColumn(
            'outExpiry',
            'Expiry',
            (b) => (b.expiryDate ? formatDate(b.expiryDate) : '—'),
            (b) => b.expiryDate ?? '',
          ),
          batchColumn(
            'outBatchQty',
            'Batch qty',
            (b) => formatQuantity(b.qty),
            (b) => b.qty,
            'right',
          ),
        ] satisfies ColumnDef<StockDocument, unknown>[])),
    {
      id: 'party',
      header: config.partyLabel,
      accessorFn: (r) => stockParty(r)?.name ?? '',
      cell: ({ row }) =>
        isTransferIn(row.original) ? (
          <StatusBadge tone="primary">From Super Admin</StatusBadge>
        ) : (
          (stockParty(row.original)?.name ?? <span className="text-muted-foreground">—</span>)
        ),
    },
    {
      id: 'note',
      header: 'Note',
      accessorKey: 'note',
      cell: ({ row }) => (
        <span className="line-clamp-1 max-w-56 text-muted-foreground">{row.original.note ?? '—'}</span>
      ),
    },
    ...(config.kind === 'out'
      ? [
          {
            id: 'files',
            header: 'Files',
            accessorFn: (r: StockDocument) => r.attachments.length,
            meta: { align: 'center' as const },
            cell: ({ row }: { row: { original: StockDocument } }) =>
              row.original.attachments.length ? (
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <Paperclip className="size-3.5" />
                  {row.original.attachments.length}
                </span>
              ) : null,
          },
        ]
      : []),
    {
      id: 'actions',
      header: '',
      meta: { align: 'right', hideable: false },
      cell: ({ row }) => (
        <RowActions
          actions={[
            { label: 'Print slip', icon: Printer, onSelect: () => printSlip(row.original) },
            {
              label: 'Edit',
              icon: Pencil,
              hidden:
                !(can('stock.update') || (labEdits && receiptOf(row.original))) || isTransferIn(row.original),
              onSelect: () => setEditing(row.original),
            },
            {
              label: 'Delete',
              icon: Trash2,
              destructive: true,
              separatorBefore: true,
              hidden:
                !(can('stock.delete') || (labEdits && receiptOf(row.original))) || isTransferIn(row.original),
              onSelect: () => setRemoving(row.original),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={config.title}
        description={
          kind === 'in' && !canReceive
            ? 'Stock this branch received from the Super Admin stock. Branches do not receive stock directly.'
            : kind === 'out' && clinic
              ? 'Stock sent to branches. Stock goes out only for an approved branch request: open it in Stock Requests and use Send stock.'
              : config.description
        }
        actions={
          kind === 'out' && clinic ? (
            <Button asChild variant="outline">
              <Link to="/stock-requests">
                <ClipboardList />
                Stock requests
              </Link>
            </Button>
          ) : can('stock.create') && canReceive ? (
            <Button onClick={() => setCreating(true)}>
              <Plus />
              New {config.title.toLowerCase()}
            </Button>
          ) : null
        }
      />
      <DataTable
        columns={columns}
        data={query.data?.data}
        meta={query.data?.meta}
        list={list}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        searchPlaceholder="Search product or note"
        exportFileName={kind === 'in' ? 'stock-in' : 'stock-out'}
        onRowClick={
          can('stock.update')
            ? (r) => !isTransferIn(r) && setEditing(r)
            : labEdits
              ? (r) => receiptOf(r) && setEditing(r)
              : undefined
        }
        emptyTitle={`No ${config.title.toLowerCase()} entries`}
        emptyDescription={config.description}
        toolbar={
          <>
            <FilterSelect
              list={list}
              name="productId"
              allLabel="All products"
              className="w-48"
              options={(products.data ?? []).map((p) => ({ value: p.id, label: p.name }))}
            />
            <FilterSelect
              list={list}
              name="partyId"
              allLabel={`All ${config.partyLabel.toLowerCase()}s`}
              options={(parties.data ?? []).map((p) => ({ value: p.id, label: p.name }))}
            />
            {kind === 'out' ? (
              <FilterSelect
                list={list}
                name="destination"
                allLabel="All destinations"
                options={destinations.map((d) => ({ value: d, label: d }))}
              />
            ) : null}
            <DateRangeFilter list={list} />
          </>
        }
      />
      <StockDocumentSheet config={config} open={creating} onOpenChange={setCreating} />
      <StockEntrySheet
        key={editing?.id ?? 'none'}
        config={config}
        entry={editing}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={labRemovalNeedsApproval ? 'Ask to delete this entry?' : 'Delete this entry?'}
        description={
          labRemovalNeedsApproval
            ? `${removingGrn?.no} is already confirmed. The Super Admin gets the request; the entry and its stock go only after approval.`
            : 'Its stock movement is reversed. This is refused if it would take the product below zero.'
        }
        confirmLabel={labRemovalNeedsApproval ? 'Send delete request' : 'Delete'}
        destructive
        onConfirm={() =>
          removing
            ? labEdits && removingGrn
              ? editGrn({ grnNo: removingGrn.no, body: { update: [], add: [], remove: [removing.id] } })
                  .unwrap()
                  .then((result) =>
                    toast.success(
                      result.applied
                        ? 'Entry deleted'
                        : 'Delete request sent to the Super Admin. The entry stays until it is approved.',
                    ),
                  )
                  .catch(toastError)
              : remove(removing.id)
                  .unwrap()
                  .then(() => toast.success('Entry deleted'))
                  .catch(toastError)
            : undefined
        }
      />
    </>
  );
}

export function StockInPage() {
  return <StockDocumentsPage kind="in" />;
}

export function StockOutPage() {
  return <StockDocumentsPage kind="out" />;
}

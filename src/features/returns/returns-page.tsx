import type { ColumnDef } from '@tanstack/react-table';
import { Eye, PackageOpen, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { DataTable } from '@/components/shared/data-table';
import { DateRangeFilter, enumOptions, FilterSelect } from '@/components/shared/list-filters';
import { PageHeader } from '@/components/shared/page-header';
import { PatientId } from '@/components/shared/patient-id';
import { RowActions } from '@/components/shared/row-actions';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { useListState } from '@/hooks/use-list-state';
import { productsApi } from '@redux/features/catalog';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDate, formatMoney, formatQuantity } from '@/lib/format';
import { useReturns, type SaleReturn } from '@redux/features/returns';
import { DISPOSITION_LABELS, REASON_LABELS } from './constants';
import { formatLabels, LabelsCell, linesFromItems, productRows } from './labels-cell';
import { ReturnFormSheet } from './return-form-sheet';
import { TruncatedText } from '@/components/shared/truncated-text';

const OPEN_LABELS = [
  ['pending', 'awaiting inspection'],
  ['quarantined', 'in quarantine'],
  ['lab', 'at the lab'],
] as const;

export function ReturnStatusBadge({ record }: { record: Pick<SaleReturn, 'status' | 'items'> }) {
  if (record.status === 'completed') return <StatusBadge tone="success">Inspected</StatusBadge>;
  const parts = OPEN_LABELS.map(([disposition, label]) => {
    const count = record.items.filter((i) => i.disposition === disposition).length;
    return count ? `${count} ${label}` : null;
  }).filter(Boolean);
  return <StatusBadge tone="warning">{parts.join(' · ') || 'Awaiting inspection'}</StatusBadge>;
}

function ReturnsTab({ onCreate }: { onCreate: () => void }) {
  const navigate = useNavigate();
  const { can } = useAuth();
  const list = useListState({ defaultSort: '-date' });
  const query = useReturns(list.query);
  const products = productsApi.useOptions();

  const mergeItems = (items: SaleReturn['items']) => {
    const merged = new Map<string, number>();
    for (const item of items) {
      const name = item.product?.name ?? 'Product';
      merged.set(name, (merged.get(name) ?? 0) + Number(item.qty));
    }
    return [...merged].map(([name, qty]) => ({ name, qty }));
  };

  const labelsOf = (items: SaleReturn['items']) => {
    const grouped = new Map<string, string[]>();
    for (const item of items) {
      if (!item.serial) continue;
      const name = item.product?.name ?? 'Product';
      grouped.set(name, [...(grouped.get(name) ?? []), item.serial]);
    }
    return [...grouped].map(([name, serials]) => ({ name, serials }));
  };

  const columns: ColumnDef<SaleReturn, unknown>[] = [
    {
      id: 'returnNo',
      header: 'Return no',
      accessorKey: 'returnNo',
      meta: { sortKey: 'returnSeq', hideable: false },
      cell: ({ row }) => <span className="font-medium">{row.original.returnNo}</span>,
    },
    {
      id: 'date',
      header: 'Received',
      accessorKey: 'date',
      meta: { sortKey: 'date' },
      cell: ({ row }) => formatDate(row.original.date),
    },
    {
      id: 'sale',
      header: 'Sale',
      accessorFn: (r) => `${r.sale?.invoiceNo ?? ''} ${r.sale?.patient?.name ?? ''}`,
      cell: ({ row }) => (
        <div>
          <div className="font-medium">{row.original.sale?.invoiceNo}</div>
          <div className="flex items-center gap-1.5">
            <TruncatedText
              text={row.original.sale?.patient?.name}
              className="text-xs text-muted-foreground"
            />
            <PatientId no={row.original.sale?.patient?.patientNo} className="text-xs" />
          </div>
        </div>
      ),
    },
    {
      id: 'reason',
      header: 'Reason',
      accessorFn: (r) => REASON_LABELS[r.reason],
      cell: ({ row }) => (
        <StatusBadge tone={row.original.reason === 'damaged' ? 'danger' : 'neutral'} dot={false}>
          {REASON_LABELS[row.original.reason]}
        </StatusBadge>
      ),
    },
    {
      id: 'items',
      header: 'Products',
      accessorFn: (r) =>
        mergeItems(r.items)
          .map((i) => `${i.name} x ${i.qty}`)
          .join('; '),
      cell: ({ row }) => (
        <ul className="space-y-0.5 text-sm">
          {mergeItems(row.original.items).map((i) => (
            <li key={i.name} className="whitespace-nowrap">
              {i.name} <span className="text-muted-foreground tabular-nums">× {formatQuantity(i.qty)}</span>
            </li>
          ))}
        </ul>
      ),
    },
    {
      id: 'labels',
      header: 'Labels',
      accessorFn: (r) => formatLabels(labelsOf(r.items)),
      cell: ({ row }) => <LabelsCell labels={labelsOf(row.original.items)} />,
    },
    {
      id: 'totalQty',
      header: 'Qty',
      accessorKey: 'totalQty',
      meta: { align: 'right' },
      cell: ({ row }) => formatQuantity(row.original.totalQty),
    },
    {
      id: 'refund',
      header: 'Refund',
      accessorKey: 'refundAmount',
      meta: { align: 'right' },
      cell: ({ row }) =>
        Number(row.original.refundAmount) > 0 ? (
          formatMoney(row.original.refundAmount)
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: ({ row }) => <ReturnStatusBadge record={row.original} />,
    },
    {
      id: 'actions',
      header: '',
      meta: { align: 'right', hideable: false },
      cell: ({ row }) => (
        <RowActions
          actions={[
            { label: 'Open', icon: Eye, onSelect: () => void navigate(`/returns/${row.original.id}`) },
          ]}
        />
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={query.data?.data}
      meta={query.data?.meta}
      list={list}
      isLoading={query.isLoading}
      isFetching={query.isFetching}
      error={query.error}
      onRetry={() => void query.refetch()}
      searchPlaceholder="Return no, invoice or patient"
      exportFileName="returns"
      exportRows={(r, own) => {
        const sale = r.sale;
        const summary = sale?.summary;
        return [
          ...productRows(
            {
              returnNo: `Sale ${sale?.invoiceNo ?? ''}`.trim(),
              date: sale?.date ? formatDate(sale.date) : null,
              sale: [sale?.invoiceNo, sale?.patient?.name, sale?.patient?.phone].filter(Boolean).join(' · '),
              refund: null,
              status: summary
                ? `Sale total ${Number(summary.total)} · Received ${Number(summary.received)} · Remaining ${Number(summary.remaining)}`
                : null,
            },
            (summary?.lines ?? []).map((l) => ({ name: l.name, qty: Number(l.qty), labels: l.labels })),
          ),
          ...productRows({ ...own, returnNo: `Return ${r.returnNo}` }, linesFromItems(r.items)),
          {},
        ];
      }}
      onRowClick={(r) => void navigate(`/returns/${r.id}`)}
      emptyTitle="No returns"
      emptyDescription="Returned deliveries and counter returns appear here."
      emptyAction={
        can('returns.create') ? (
          <Button size="sm" onClick={onCreate}>
            <PackageOpen />
            Receive return
          </Button>
        ) : null
      }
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
            name="status"
            allLabel="All statuses"
            className="w-48"
            options={[
              { value: 'pending', label: 'Awaiting inspection' },
              { value: 'completed', label: 'Inspected' },
            ]}
          />
          <FilterSelect
            list={list}
            name="stage"
            allLabel="Any step"
            className="w-48"
            options={[
              { value: 'inspect', label: 'To check' },
              { value: 'approve', label: 'Waiting for approval' },
            ]}
          />
          <FilterSelect
            list={list}
            name="disposition"
            allLabel="Any outcome"
            className="w-44"
            options={enumOptions(['restocked', 'damaged', 'supplier'] as const, DISPOSITION_LABELS)}
          />
          <FilterSelect
            list={list}
            name="reason"
            allLabel="All reasons"
            options={enumOptions(
              (Object.keys(REASON_LABELS) as (keyof typeof REASON_LABELS)[]).filter((r) => r !== 'expired'),
              REASON_LABELS,
            )}
          />
          <DateRangeFilter list={list} />
        </>
      }
    />
  );
}

export function ReturnsPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(params.get('new') === '1');
  const presetSale = params.get('saleId');
  const presetLabel = params.get('saleLabel');

  const closeSheet = (open: boolean) => {
    setCreating(open);
    if (!open && params.has('new')) {
      for (const key of ['new', 'saleId', 'saleLabel']) params.delete(key);
      setParams(params, { replace: true });
    }
  };

  return (
    <>
      <PageHeader
        title="Returns"
        description="Products that came back. Inspect each item: back into stock, damaged, or sent to the supplier. Damaged on arrival? Request a free replacement from the return."
        actions={
          can('returns.create') ? (
            <Button onClick={() => setCreating(true)}>
              <Undo2 />
              Receive return
            </Button>
          ) : null
        }
      />
      <ReturnsTab onCreate={() => setCreating(true)} />
      <ReturnFormSheet
        key={presetSale ?? 'blank'}
        open={creating}
        onOpenChange={closeSheet}
        initialSale={presetSale ? { id: presetSale, label: presetLabel ?? '' } : undefined}
      />
    </>
  );
}

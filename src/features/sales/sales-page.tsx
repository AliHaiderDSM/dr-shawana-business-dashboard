import { getRegion } from '@/lib/region';
import { productsApi } from '@redux/features/catalog';
import { useBranchOptions, useSeesEveryBranchSale } from '@/lib/auth/branches';
import type { ColumnDef } from '@tanstack/react-table';
import {
  Ban,
  CheckCircle2,
  Eye,
  HandCoins,
  LayoutList,
  Pencil,
  Plus,
  Printer,
  Trash2,
  Truck,
  Undo2,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DataTable } from '@/components/shared/data-table';
import { DateRangeFilter, enumOptions, FilterCombobox, FilterSelect } from '@/components/shared/list-filters';
import { PatientId } from '@/components/shared/patient-id';
import { PageHeader } from '@/components/shared/page-header';
import { RowActions } from '@/components/shared/row-actions';
import { StatusBadge } from '@/components/shared/status-badge';
import { TruncatedText } from '@/components/shared/truncated-text';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useStaffList } from '@redux/features/staff';
import { useListState } from '@/hooks/use-list-state';
import { toastError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';
import { branchStore } from '@/lib/auth/session';
import { cn } from '@/lib/utils';
import { TraceNumber } from '@/features/trace/trace-page';
import { formatLabels, replacementState } from '@/features/returns/labels-cell';
import {
  formatAmount,
  formatCount,
  formatDate,
  formatDateTime,
  formatMoney,
  formatQuantity,
} from '@/lib/format';
import {
  salesApi,
  useApproveSalePaymentsMutation,
  useSaleBatches,
  useSaleCities,
  useSales,
  type SaleListItem,
} from '@redux/features/sales';
import { deliveryLabel, PAYMENT_STATUS_LABELS, SALE_TYPE_LABELS } from './constants';
import { DeliveryBadge, useOrderActions } from './delivery-actions';
import { SalePaymentSheet } from './sale-detail-page';

const OWN_ONLY = new Set(['front_desk', 'team_manager', 'sales']);

const CLINIC_ONLY_COLUMNS = new Set(['labels', 'refund']);

const returnLabel = (s: SaleListItem) =>
  Number(s.returnedQty) >= Number(s.totalQty) ? 'Returned' : `${formatQuantity(s.returnedQty)} returned`;

type ChangeableSale = Pick<SaleListItem, 'createdBy'> & { branchId?: string; branch?: { id: string } | null };

export function useCanChangeSale() {
  const { me, can, isSuperAdmin } = useAuth();
  const everyBranch = Boolean(me?.profile.canBookAllBranches);
  const ownBranches = new Set([me?.branch?.id, ...(me?.visitingBranches ?? []).map((b) => b.id)]);
  const elsewhere = (sale: ChangeableSale) => {
    const branchId = sale.branchId ?? sale.branch?.id;
    return !isSuperAdmin && Boolean(branchId) && !ownBranches.has(branchId);
  };
  return (sale: ChangeableSale, action: 'update' | 'delete') => {
    if (!can(`sales.${action}`)) return false;
    if (elsewhere(sale)) return everyBranch;
    return !OWN_ONLY.has(me?.role ?? '') || sale.createdBy === me?.profile.id;
  };
}

export function SalesPage() {
  const navigate = useNavigate();
  const { me, can } = useAuth();
  const canSeeDeleted = me?.role === 'branch_admin' || me?.role === 'super_admin';
  const canChange = useCanChangeSale();
  const everyBranch = useSeesEveryBranchSale();
  const branches = useBranchOptions(everyBranch);
  const products = productsApi.useOptions();
  const open = (sale: SaleListItem, path = `/sales/${sale.id}`) => {
    if (everyBranch && sale.branch) branchStore.setViewBranch(sale.branch.id);
    void navigate(path);
  };
  const list = useListState({ defaultSort: '-invoiceSeq' });
  const deletedView = canSeeDeleted && list.filters.deleted === 'true';
  const salesQuery: Record<string, unknown> = { ...list.query };
  if (!canSeeDeleted) delete salesQuery.deleted;
  const query = useSales(salesQuery);
  const cities = useSaleCities();
  const batches = useSaleBatches();
  const staff = useStaffList({ pageSize: 100 }, can('staff.view'));
  const [remove] = salesApi.useRemove();
  const orders = useOrderActions();
  const [removing, setRemoving] = useState<SaleListItem | null>(null);
  const [paying, setPaying] = useState<SaleListItem | null>(null);
  const [payKey, setPayKey] = useState(0);
  const due = list.filters.due === 'true';
  const awaiting = list.filters.deliveryStatus === 'pending';
  const approval = list.filters.paymentStatus === 'awaiting_approval';
  const completed = list.filters.completed === 'true';
  const pending = list.filters.pending === 'true';
  const direct = Boolean(getRegion().directOnlineSales);
  const [approve] = useApproveSalePaymentsMutation();
  const byBranch = query.data?.meta.byBranch;
  const totals = query.data?.meta.totals;

  const totalCount = query.data?.meta.total ?? 0;
  const firstIndex = (list.page - 1) * list.pageSize;

  const batchOptions = (batches.data ?? []).map((b) => ({
    value: b.batchNo,
    label: b.batchNo,
    hint: b.products.join(', '),
  }));
  const pickedBatch = list.filters.batchNo;
  if (pickedBatch && !batchOptions.some((b) => b.value === pickedBatch))
    batchOptions.unshift({ value: pickedBatch, label: pickedBatch, hint: '' });

  const columns: ColumnDef<SaleListItem, unknown>[] = [
    {
      id: 'sr',
      header: 'Sr.',
      meta: { hideable: false },
      accessorFn: (_s, index) => totalCount - firstIndex - index,
      cell: ({ row }) => (
        <span className="text-muted-foreground tabular-nums">{totalCount - firstIndex - row.index}</span>
      ),
    },
    {
      id: 'invoiceNo',
      header: 'Invoice',
      accessorKey: 'invoiceNo',
      meta: { sortKey: 'invoiceSeq', hideable: false },
      cell: ({ row }) => <TraceNumber number={row.original.invoiceNo} />,
    },
    ...(everyBranch
      ? [
          {
            id: 'branch',
            header: 'Branch',
            accessorFn: (r: SaleListItem) => r.branch?.code ?? '',
            cell: ({ row }: { row: { original: SaleListItem } }) =>
              row.original.branch ? (
                <span
                  title={row.original.branch.name}
                  className="rounded-md bg-primary-soft px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-primary-soft-foreground"
                >
                  {row.original.branch.code}
                </span>
              ) : (
                '—'
              ),
          } satisfies ColumnDef<SaleListItem, unknown>,
        ]
      : []),
    {
      id: 'date',
      header: 'Date',
      accessorKey: 'date',
      meta: { sortKey: 'date' },
      cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.date)}</span>,
    },
    {
      id: 'customer',
      header: 'Customer',
      accessorFn: (s) => s.patient?.name ?? '',
      cell: ({ row }) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <TruncatedText text={row.original.patient?.name} className="font-medium" maxWidth="10rem" />
            <PatientId no={row.original.patient?.patientNo} className="text-xs" />
          </div>
          <div className="text-xs text-muted-foreground">{row.original.patient?.phone ?? ''}</div>
        </div>
      ),
    },
    {
      id: 'products',
      header: 'Products',
      accessorFn: (s) =>
        (s.products ?? []).map((p) => (p.qty ? `${p.name} x ${Number(p.qty)}` : p.name)).join('; '),
      cell: ({ row }) => (
        <ul className="space-y-0.5">
          {(row.original.products ?? []).map((p, index) => (
            <li key={`${p.name}-${index}`} className="max-w-56 truncate" title={p.name}>
              {p.name}
              {p.qty ? (
                <span className="text-muted-foreground tabular-nums"> × {formatQuantity(p.qty)}</span>
              ) : null}
            </li>
          ))}
        </ul>
      ),
    },
    {
      id: 'labels',
      header: 'Labels',
      accessorFn: (s) => formatLabels(s.labels),
      meta: { exportOnly: true },
    },
    {
      id: 'type',
      header: 'Type',
      accessorFn: (s) => SALE_TYPE_LABELS[s.saleType],
      cell: ({ row }) => (
        <StatusBadge tone={row.original.saleType === 'online' ? 'info' : 'neutral'} dot={false}>
          {SALE_TYPE_LABELS[row.original.saleType]}
        </StatusBadge>
      ),
    },
    {
      id: 'qty',
      header: 'Qty',
      accessorKey: 'totalQty',
      meta: { align: 'right' },
      cell: ({ row }) => formatQuantity(row.original.totalQty),
    },
    {
      id: 'subtotal',
      header: 'Actual amount',
      accessorKey: 'grossAmount',
      meta: { align: 'right' },
      cell: ({ row }) => formatAmount(row.original.grossAmount),
    },
    {
      id: 'discount',
      header: 'Discount',
      accessorKey: 'discountTotal',
      meta: { align: 'right' },
      cell: ({ row }) =>
        Number(row.original.discountTotal) ? (
          <span className="text-destructive tabular-nums">−{formatAmount(row.original.discountTotal)}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    ...(getRegion().clinic
      ? []
      : [
          {
            id: 'deliveryCharge',
            header: 'Delivery',
            accessorKey: 'deliveryCharge',
            meta: { align: 'right' },
            cell: ({ row }) =>
              Number(row.original.deliveryCharge) ? (
                formatAmount(row.original.deliveryCharge)
              ) : (
                <span className="text-muted-foreground">—</span>
              ),
          } satisfies ColumnDef<SaleListItem>,
        ]),
    {
      id: 'remaining',
      header: 'Remaining',
      accessorKey: 'remaining',
      meta: { align: 'right' },
      cell: ({ row }) =>
        Number(row.original.remaining) > 0 ? (
          <span className="font-medium text-destructive tabular-nums">
            {formatAmount(row.original.remaining)}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: 'refund',
      header: 'Return',
      accessorFn: (s) =>
        s.returns > 0
          ? `${returnLabel(s)}${Number(s.refund) > 0 ? ` · ${s.refund} refunded` : ' · no refund'}`
          : '',
      cell: ({ row }) =>
        row.original.returns > 0 ? (
          <div className="flex flex-col items-start gap-0.5">
            <StatusBadge tone="danger">{returnLabel(row.original)}</StatusBadge>
            <span
              className={cn(
                'text-xs whitespace-nowrap tabular-nums',
                Number(row.original.refund) > 0 ? 'text-destructive' : 'text-muted-foreground',
              )}
            >
              {Number(row.original.refund) > 0
                ? `${formatAmount(row.original.refund)} refunded`
                : 'No refund'}
            </span>
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: 'net',
      header: 'Net amount',
      accessorKey: 'netAmount',
      meta: { align: 'right' },
      cell: ({ row }) => <span className="font-medium">{formatAmount(row.original.netAmount)}</span>,
    },
    {
      id: 'received',
      header: 'Received',
      accessorKey: 'received',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="text-success tabular-nums">{formatAmount(row.original.received)}</span>
      ),
    },
    {
      id: 'enteredBy',
      header: 'Entry by',
      accessorFn: (s) => `${formatDateTime(s.createdAt)} ${s.enteredBy ?? ''}`,
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <div className="tabular-nums">{formatDateTime(row.original.createdAt)}</div>
          <div className="text-xs text-muted-foreground">{row.original.enteredBy ?? '—'}</div>
        </div>
      ),
    },
    {
      id: 'payment',
      header: 'Payment',
      accessorKey: 'paymentStatus',
      cell: ({ row }) =>
        row.original.paymentStatus === 'partial' ? (
          <div className="flex flex-col items-start gap-0.5">
            <StatusBadge tone="success">Paid</StatusBadge>
            <span className="text-xs whitespace-nowrap text-destructive tabular-nums">
              {formatAmount(row.original.remaining)} due
            </span>
          </div>
        ) : (
          <StatusBadge status={row.original.paymentStatus} />
        ),
    },
    {
      id: 'delivery',
      header: direct ? 'Order status' : 'Delivery',
      accessorFn: (s) => (s.deliveryStatus ? deliveryLabel(s.deliveryStatus) : ''),
      cell: ({ row }) =>
        row.original.deliveryStatus ? (
          <div>
            <DeliveryBadge status={row.original.deliveryStatus} />
            {row.original.dispatchedOn && !direct ? (
              <div className="mt-0.5 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                {formatDate(row.original.dispatchedOn)}
              </div>
            ) : null}
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    deletedView
      ? {
          id: 'deletedAction',
          header: 'Action',
          meta: { align: 'right', hideable: false },
          cell: ({ row }) => (
            <div className="text-right leading-tight whitespace-nowrap">
              <div className="text-xs font-medium text-destructive">Deleted</div>
              <div className="text-xs">{row.original.deletedByName ?? '—'}</div>
              <div className="text-xs text-muted-foreground">
                {row.original.deletedAt ? formatDateTime(row.original.deletedAt) : '—'}
              </div>
            </div>
          ),
        }
      : {
          id: 'actions',
          header: '',
          meta: { align: 'right', hideable: false },
          cell: ({ row }) => {
            const s = row.original;
            const online = s.saleType === 'online';
            return (
              <RowActions
                actions={[
                  { label: 'Open', icon: Eye, onSelect: () => open(s) },
                  { label: 'Print bill', icon: Printer, onSelect: () => open(s, `/print/bill/${s.id}`) },
                  {
                    label: 'Approve payment',
                    icon: CheckCircle2,
                    hidden:
                      s.paymentStatus !== 'awaiting_approval' ||
                      s.deliveryStatus === 'cancelled' ||
                      !can('salePayments.update'),
                    onSelect: () =>
                      approve({ id: s.id, ...(everyBranch && s.branch ? { branchId: s.branch.id } : {}) })
                        .unwrap()
                        .then(() => toast.success(`${s.invoiceNo}: payment approved`))
                        .catch(toastError),
                  },
                  {
                    label: 'Mark as paid',
                    icon: HandCoins,
                    hidden: Number(s.remaining) <= 0 || !canChange(s, 'update'),
                    onSelect: () => {
                      setPaying(s);
                      setPayKey((k) => k + 1);
                    },
                  },
                  {
                    label: 'Edit',
                    icon: Pencil,
                    hidden:
                      !canChange(s, 'update') ||
                      s.deliveryStatus === 'returned' ||
                      s.deliveryStatus === 'cancelled',
                    onSelect: () => open(s, `/sales/${s.id}/edit`),
                  },
                  {
                    label: 'Dispatch',
                    icon: Truck,
                    separatorBefore: true,
                    hidden:
                      !online ||
                      s.deliveryStatus !== 'pending' ||
                      !can('sales.update') ||
                      Boolean(s.fulfillmentBranchId),
                    onSelect: () => orders.dispatch(s),
                  },
                  {
                    label: 'Mark returned',
                    icon: Undo2,
                    hidden:
                      !getRegion().clinic ||
                      !online ||
                      (s.deliveryStatus !== 'dispatched' && s.deliveryStatus !== 'delivered') ||
                      !can('sales.update'),
                    onSelect: () => orders.returned(s),
                  },
                  {
                    label: 'Cancel order',
                    icon: Ban,
                    hidden: !online || s.deliveryStatus !== 'pending' || !canChange(s, 'update'),
                    onSelect: () => orders.cancel(s),
                  },
                  {
                    label: 'Delete',
                    icon: Trash2,
                    destructive: true,
                    separatorBefore: true,
                    hidden: !canChange(s, 'delete'),
                    onSelect: () => setRemoving(s),
                  },
                ]}
              />
            );
          },
        },
  ];

  return (
    <>
      <PageHeader
        title="Sales"
        description={`Every sale in ${everyBranch ? 'every' : 'this'} branch. Totals cover all matching sales, not just this page.`}
        actions={
          <>
            {canSeeDeleted ? (
              <ToggleGroup
                type="single"
                variant="outline"
                value={deletedView ? 'deleted' : 'entries'}
                onValueChange={(value) =>
                  value && list.setFilter('deleted', value === 'deleted' ? 'true' : undefined)
                }
              >
                <ToggleGroupItem value="entries" className="h-9 px-3" aria-label="Entries">
                  <LayoutList />
                  Entries
                </ToggleGroupItem>
                <ToggleGroupItem value="deleted" className="h-9 px-3" aria-label="Deleted">
                  <Trash2 />
                  Deleted
                </ToggleGroupItem>
              </ToggleGroup>
            ) : null}
            {can('sales.create') ? (
              <Button asChild>
                <Link to="/sales/new">
                  <Plus />
                  Add sale
                </Link>
              </Button>
            ) : null}
          </>
        }
      />
      {byBranch?.length ? (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {byBranch.map((b) => {
            const selected = list.filters.branchId === b.branchId;
            return (
              <button
                key={b.branchId}
                type="button"
                onClick={() => list.setFilter('branchId', selected ? undefined : b.branchId)}
                className={cn(
                  'rounded-xl border bg-card p-4 text-left shadow-xs transition-colors hover:border-border-strong',
                  selected && 'border-primary ring-1 ring-primary',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{b.branchName}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {formatCount(b.count)} sales · {formatQuantity(b.qty)} qty
                  </span>
                </div>
                <div className="mt-2 text-xl font-semibold tabular-nums">{formatMoney(b.total)}</div>
              </button>
            );
          })}
        </div>
      ) : null}
      <DataTable
        columns={getRegion().clinic ? columns : columns.filter((c) => !CLINIC_ONLY_COLUMNS.has(c.id ?? ''))}
        data={query.data?.data}
        meta={query.data?.meta}
        list={list}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        searchPlaceholder="Invoice, customer or phone"
        exportFileName="sales"
        exportRows={(s, own) => [
          own,
          ...(s.replacements ?? []).map((r) => ({
            invoiceNo: r.replacementNo,
            branch: own.branch ?? null,
            date: r.date,
            customer: own.customer ?? null,
            products: r.products,
            labels: formatLabels(r.labels) || null,
            type: 'Replacement',
            qty: Number(r.totalQty),
            delivery: replacementState(r.status),
          })),
        ]}
        onRowClick={deletedView ? undefined : (s) => open(s)}
        emptyTitle={deletedView ? 'No deleted sales' : 'No sales yet'}
        dense
        totalsRow={
          totals
            ? {
                invoiceNo: `Total · ${formatCount(query.data?.meta.total ?? 0)} sales`,
                qty: formatQuantity(totals.qty),
                subtotal: formatAmount(totals.gross),
                discount: Number(totals.discountTotal) ? (
                  <span className="text-destructive tabular-nums">−{formatAmount(totals.discountTotal)}</span>
                ) : (
                  formatAmount(totals.discountTotal)
                ),
                deliveryCharge: formatAmount(totals.deliveryCharge),
                remaining: Number(totals.remaining) ? (
                  <span className="text-destructive tabular-nums">−{formatAmount(totals.remaining)}</span>
                ) : (
                  formatAmount(totals.remaining)
                ),
                refund: formatAmount(totals.refund),
                net: formatAmount(totals.net),
                received: <span className="text-success tabular-nums">{formatAmount(totals.received)}</span>,
              }
            : undefined
        }
        quickFilters={
          <div
            className="inline-flex items-center gap-1 rounded-lg bg-muted p-1"
            role="tablist"
            aria-label="Sale status"
          >
            {(
              [
                ['all', 'All sales', !due && !awaiting && !approval && !completed && !pending],
                ['completed', 'Completed', completed],
                ['pending', 'Pending', pending],
                ['due', 'Payment pending', due],
                ['approval', 'Awaiting approval', approval],
                ['awaiting', 'Awaiting dispatch', awaiting],
              ] as const
            )
              .filter(([key]) => !direct || (key !== 'approval' && key !== 'awaiting'))
              .map(([key, label, active]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  title={
                    key === 'pending'
                      ? direct
                        ? 'Payment still pending'
                        : 'Payment or dispatch still pending'
                      : undefined
                  }
                  onClick={() =>
                    list.setFilters({
                      completed: key === 'completed' ? 'true' : undefined,
                      pending: key === 'pending' ? 'true' : undefined,
                      due: key === 'due' ? 'true' : undefined,
                      paymentStatus: key === 'approval' ? 'awaiting_approval' : undefined,
                      deliveryStatus: key === 'awaiting' ? 'pending' : undefined,
                    })
                  }
                  className={cn(
                    'h-8 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors',
                    active && 'bg-background shadow-xs',
                    key === 'approval'
                      ? 'text-warning-soft-foreground hover:text-warning-soft-foreground'
                      : key === 'awaiting'
                        ? 'text-info-soft-foreground hover:text-info-soft-foreground'
                        : active
                          ? 'text-foreground'
                          : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {label}
                </button>
              ))}
          </div>
        }
        toolbar={
          <>
            <DateRangeFilter list={list} placeholder="Sale date" />
            <DateRangeFilter list={list} fromKey="enteredFrom" toKey="enteredTo" placeholder="Entered on" />
            <FilterSelect
              list={list}
              name="customerType"
              allLabel="New & repeat"
              className="w-40"
              options={[
                { value: 'new', label: 'New sale' },
                { value: 'repeat', label: 'Repeat sale' },
              ]}
            />
            {everyBranch ? (
              <FilterSelect
                list={list}
                name="branchId"
                allLabel="All branches"
                className="w-44"
                options={(branches.data ?? [])
                  .filter((b) => b.kind === 'branch')
                  .map((b) => ({ value: b.id, label: b.name }))}
              />
            ) : null}
            {cities.data?.length ? (
              <FilterCombobox
                list={list}
                name="city"
                allLabel="All cities"
                className="w-40"
                options={cities.data.map((c) => ({ value: c, label: c }))}
              />
            ) : null}
            <FilterSelect
              list={list}
              name="productId"
              allLabel="All products"
              className="w-48"
              options={(products.data ?? []).map((p) => ({ value: p.id, label: p.name }))}
            />
            {batches.data?.length || list.filters.batchNo ? (
              <FilterCombobox
                list={list}
                name="batchNo"
                allLabel="All batches"
                className="w-56"
                contentClassName="w-lg max-w-[calc(100vw-2rem)] [&_[cmdk-item]>span:first-of-type]:shrink-0"
                options={batchOptions}
              />
            ) : null}
            <FilterSelect
              list={list}
              name="saleType"
              allLabel="Office & online"
              className="w-40"
              options={enumOptions(['office', 'online'] as const, SALE_TYPE_LABELS)}
            />
            <FilterSelect
              list={list}
              name="paymentStatus"
              allLabel="Any payment"
              className="w-36"
              options={enumOptions(
                direct
                  ? (['paid', 'partial', 'unpaid'] as const)
                  : (['paid', 'partial', 'unpaid', 'awaiting_approval'] as const),
                PAYMENT_STATUS_LABELS,
              )}
            />
            <FilterSelect
              list={list}
              name="method"
              allLabel="Cash & online"
              className="w-36"
              options={[
                { value: 'cash', label: 'Cash' },
                { value: 'online', label: 'Online' },
              ]}
            />
            {direct ? null : (
              <FilterSelect
                list={list}
                name="deliveryStatus"
                allLabel="Any delivery"
                className="w-36"
                options={(['pending', 'dispatched', 'returned', 'cancelled'] as const).map((value) => ({
                  value,
                  label: deliveryLabel(value),
                }))}
              />
            )}
            {staff.data?.data.length ? (
              <FilterSelect
                list={list}
                name="createdBy"
                allLabel="All staff"
                className="w-40"
                options={staff.data.data.map((s) => ({ value: s.id, label: `${s.firstName} ${s.lastName}` }))}
              />
            ) : null}
          </>
        }
      />
      {orders.dialogs}
      {paying ? (
        <SalePaymentSheet
          key={payKey}
          saleId={paying.id}
          payment={null}
          suggested={paying.remaining}
          open
          onOpenChange={(open) => !open && setPaying(null)}
        />
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Delete sale ${removing?.invoiceNo ?? ''}?`}
        description="Its stock is put back and its payments are removed from the accounts."
        confirmLabel="Delete"
        destructive
        onConfirm={() =>
          removing
            ? remove(removing.id)
                .unwrap()
                .then(() => toast.success('Sale deleted'))
                .catch(toastError)
            : undefined
        }
      />
    </>
  );
}

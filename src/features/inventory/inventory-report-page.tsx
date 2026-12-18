import type { ColumnDef } from '@tanstack/react-table';
import { endOfMonth, startOfMonth } from 'date-fns';
import { History } from 'lucide-react';
import { Fragment, useState } from 'react';
import { DataTable } from '@/components/shared/data-table';
import { DateRangeFilter, FilterSelect } from '@/components/shared/list-filters';
import { PageHeader } from '@/components/shared/page-header';
import { PrintButton } from '@/components/shared/print-button';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { categoriesApi, productsApi, suppliersApi } from '@redux/features/catalog';
import { useInWarehouse } from '@/lib/auth/branches';
import { useListState } from '@/hooks/use-list-state';
import { getRegion } from '@/lib/region';
import { formatDate, formatQuantity, isoDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Link, useNavigate } from 'react-router';
import {
  useGetStockOutReportQuery,
  useInventoryReport,
  type InventoryReport,
} from '@redux/features/inventory';

type ReportRow = InventoryReport['rows'][number] & { isTotal?: boolean; serial?: number };
type QuantityKey = keyof InventoryReport['totals'];
type BranchPart = 'sent' | 'sold' | 'booked' | 'returned' | 'writtenOff' | 'inBranch';

const QUANTITY_COLUMNS: { key: QuantityKey; label: string }[] = [
  { key: 'stockIn', label: 'Stock in' },
  { key: 'stockOut', label: 'Stock out' },
  { key: 'sold', label: 'Sold' },
  { key: 'returned', label: 'Returned' },
  { key: 'adjusted', label: 'Written off' },
  { key: 'replaced', label: 'Replaced' },
  { key: 'closing', label: 'Total stock' },
];

const ONE_BRANCH_COLUMNS: { key: QuantityKey; label: string }[] = [
  { key: 'stockIn', label: 'Stock in' },
  { key: 'stockOut', label: 'Stock out' },
  { key: 'officeSold', label: 'Office sale' },
  { key: 'onlineSold', label: 'Online sale' },
  { key: 'sold', label: 'Total sold' },
  { key: 'closing', label: 'Total stock' },
];

const SUPER_ADMIN_COLUMNS: { key: QuantityKey; label: string }[] = [
  { key: 'stockIn', label: 'Stock in' },
  { key: 'stockOut', label: 'Sent to branches' },
  { key: 'branchSold', label: 'Sold in branches' },
  { key: 'branchReturned', label: 'Returned in branches' },
  { key: 'branchWrittenOff', label: 'Written off in branches' },
  { key: 'inBranch', label: 'Now in branches' },
  { key: 'adjusted', label: 'Written off (Super Admin)' },
  { key: 'closing', label: 'Super Admin stock' },
  { key: 'total', label: 'Total' },
];

const OWN_STOCK = 'own-stock';

const OWN_STOCK_COLUMNS: { key: QuantityKey; label: string }[] = [
  { key: 'stockIn', label: 'Stock in' },
  { key: 'stockOut', label: 'Sent to branches' },
  { key: 'adjusted', label: 'Written off' },
  { key: 'closing', label: 'Super Admin stock' },
];

const BRANCH_COLUMNS: { key: QuantityKey; label: string }[] = [
  { key: 'stockOut', label: 'Stock out' },
  { key: 'branchSold', label: 'Sale qty' },
  { key: 'branchReturned', label: 'Returned' },
  { key: 'branchWrittenOff', label: 'Written off' },
  { key: 'inBranch', label: 'In branch (offices qty)' },
];

const BOOKED_COLUMN: { key: QuantityKey; label: string } = {
  key: 'booked',
  label: 'Booked (not dispatched)',
};

const SHOW: { value: string; label: string; keep: (r: InventoryReport['rows'][number]) => boolean }[] = [
  { value: 'booked', label: 'Booked orders (not dispatched)', keep: (r) => Number(r.booked) > 0 },
  { value: 'stockIn', label: 'Stock in', keep: (r) => Number(r.stockIn) > 0 },
  { value: 'stockOut', label: 'Stock out', keep: (r) => Number(r.stockOut) > 0 },
  { value: 'sold', label: 'Sold', keep: (r) => Number(r.sold) > 0 || Number(r.branchSold) > 0 },
  {
    value: 'returned',
    label: 'Returned',
    keep: (r) => Number(r.returned) > 0 || Number(r.branchReturned) > 0,
  },
  {
    value: 'writtenOff',
    label: 'Written off',
    keep: (r) => Number(r.adjusted) < 0 || Number(r.branchWrittenOff) > 0,
  },
  { value: 'replaced', label: 'Replaced', keep: (r) => Number(r.replaced) > 0 },
  { value: 'inStock', label: 'In stock', keep: (r) => Number(r.closing) > 0 },
  { value: 'outOfStock', label: 'Out of stock', keep: (r) => Number(r.closing) <= 0 },
];

const CLINIC_ONLY_SHOW = new Set(['returned', 'writtenOff', 'replaced']);

const OUTGOING = new Set<QuantityKey>([
  'stockOut',
  'sold',
  'officeSold',
  'onlineSold',
  'branchSold',
  'replaced',
  'branchWrittenOff',
]);

function signedValue(outgoing: boolean, value: string | number) {
  const n = Number(value) || 0;
  return outgoing && n !== 0 ? -Math.abs(n) : n;
}

function SignedQuantity({
  value,
  outgoing,
  className,
}: {
  value: string | number;
  outgoing: boolean;
  className?: string;
}) {
  const n = signedValue(outgoing, value);
  return (
    <span className={cn('tabular-nums', n < 0 && 'text-destructive', className)}>
      {n < 0 ? `−${formatQuantity(String(-n))}` : formatQuantity(String(n))}
    </span>
  );
}

const columnsFor = (
  quantities: typeof QUANTITY_COLUMNS,
  range: { from?: string; to?: string },
): ColumnDef<ReportRow, unknown>[] => [
  {
    id: 'sr',
    header: 'Sr.',
    meta: { hideable: false },
    accessorFn: (r) => (r.isTotal ? '' : r.serial),
    cell: ({ row }) =>
      row.original.isTotal ? null : (
        <span className="text-muted-foreground tabular-nums">{row.original.serial}</span>
      ),
  },
  {
    id: 'name',
    header: 'Product',
    accessorKey: 'name',
    meta: { hideable: false },
    cell: ({ row }) =>
      row.original.isTotal ? (
        <span className="font-medium">{row.original.name}</span>
      ) : (
        <Link
          to={`/stock/${row.original.productId}${rangeQuery(range)}`}
          className="font-medium text-primary hover:underline"
          title="Full history of this product"
          onClick={(e) => e.stopPropagation()}
        >
          {row.original.name}
        </Link>
      ),
  },
  {
    id: 'category',
    header: 'Category',
    accessorFn: (r) => r.categoryName ?? '',
    cell: ({ row }) => (row.original.isTotal ? '' : (row.original.categoryName ?? '—')),
  },
  ...quantities.map<ColumnDef<ReportRow, unknown>>(({ key, label }) => ({
    id: key,
    header: label,
    accessorKey: key,
    meta: {
      align: 'right',
      exportValue: (r: unknown) => signedValue(OUTGOING.has(key), (r as ReportRow)[key]),
    },
    cell: ({ row }) => (
      <SignedQuantity
        value={row.original[key]}
        outgoing={OUTGOING.has(key)}
        className={cn((key === 'closing' || key === 'inBranch') && 'font-semibold')}
      />
    ),
  })),
];

function BranchSplitSheet({
  row,
  onClose,
  onHistory,
}: {
  row: ReportRow | null;
  onClose: () => void;
  onHistory: () => void;
}) {
  const branches = (row?.branches ?? []).filter(
    (b) => Number(b.sent) || Number(b.sold) || Number(b.returned) || Number(b.inBranch),
  );
  const sum = (part: BranchPart) => branches.reduce((total, b) => total + (Number(b[part]) || 0), 0);
  const parts: { part: BranchPart; label: string; outgoing: boolean }[] = [
    { part: 'sent', label: 'Sent', outgoing: false },
    { part: 'sold', label: 'Sold', outgoing: true },
    { part: 'booked', label: 'Booked', outgoing: false },
    { part: 'returned', label: 'Returned', outgoing: false },
    { part: 'writtenOff', label: 'Written off', outgoing: true },
    { part: 'inBranch', label: 'Now in branch', outgoing: false },
  ];
  return (
    <Sheet open={Boolean(row)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
        {row ? (
          <>
            <SheetHeader>
              <SheetTitle>{row.name}</SheetTitle>
              <SheetDescription>
                Which branch got this product, what each one sold and got back, and what it holds now, with
                the batches it holds. Stock that goes out shows with a minus.
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-4 px-4 pb-6">
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                {(
                  [
                    ['Stock in', 'stockIn'],
                    ['Sent to branches', 'stockOut'],
                    ['Super Admin stock', 'closing'],
                    ['Total (branches + Super Admin)', 'total'],
                  ] as const
                ).map(([label, key]) => (
                  <div key={key} className="rounded-lg border bg-muted/30 px-3 py-2">
                    <div className="text-xs text-muted-foreground">{label}</div>
                    <SignedQuantity value={row[key]} outgoing={OUTGOING.has(key)} className="font-semibold" />
                  </div>
                ))}
              </div>
              {branches.length ? (
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 text-xs text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Branch</th>
                        {parts.map((p) => (
                          <th key={p.part} className="px-3 py-2 text-right font-medium">
                            {p.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {branches.map((b) => (
                        <Fragment key={b.branchId}>
                          <tr className={cn('border-t', b.batches.length > 0 && '[&>td]:pb-1')}>
                            <td className="px-3 py-2 font-medium">{b.branchName}</td>
                            {parts.map((p) => (
                              <td key={p.part} className="px-3 py-2 text-right">
                                <SignedQuantity
                                  value={b[p.part]}
                                  outgoing={p.outgoing}
                                  className={cn(p.part === 'inBranch' && 'font-semibold')}
                                />
                              </td>
                            ))}
                          </tr>
                          {b.batches.length > 0 ? (
                            <tr>
                              <td colSpan={parts.length + 1} className="px-3 pb-2">
                                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                  <span className="text-muted-foreground">Batches:</span>
                                  {b.batches.map((x) => (
                                    <span
                                      key={`${x.batchNo ?? ''}|${x.expiryDate ?? ''}`}
                                      className="inline-flex items-center gap-1.5 rounded-md border bg-muted/30 px-2 py-0.5"
                                    >
                                      <span className="font-mono font-medium">{x.batchNo ?? 'No batch'}</span>
                                      {x.expiryDate ? (
                                        <span className="text-muted-foreground">
                                          exp {formatDate(x.expiryDate)}
                                        </span>
                                      ) : null}
                                      <span className="font-semibold tabular-nums">
                                        {formatQuantity(x.qty)}
                                      </span>
                                    </span>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          ) : null}
                        </Fragment>
                      ))}
                    </tbody>
                    <tfoot className="border-t bg-muted/40 font-semibold">
                      <tr>
                        <td className="px-3 py-2">Total</td>
                        {parts.map((p) => (
                          <td key={p.part} className="px-3 py-2 text-right">
                            <SignedQuantity value={sum(p.part)} outgoing={p.outgoing} />
                          </td>
                        ))}
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : (
                <p className="rounded-lg border px-3 py-6 text-center text-sm text-muted-foreground">
                  No branch got this product in this period.
                </p>
              )}
              <Button variant="outline" onClick={onHistory}>
                <History />
                Full history
              </Button>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function rangeQuery(range: { from?: string; to?: string }) {
  const q = new URLSearchParams();
  if (range.from) q.set('from', range.from);
  if (range.to) q.set('to', range.to);
  const text = q.toString();
  return text ? `?${text}` : '';
}

export function InventoryReportPage() {
  const navigate = useNavigate();
  const list = useListState();
  const [split, setSplit] = useState<ReportRow | null>(null);
  const from = list.filters.from;
  const to = list.filters.to;
  const period =
    from && to
      ? `${formatDate(from)} to ${formatDate(to)}`
      : from
        ? `from ${formatDate(from)}`
        : to
          ? `up to ${formatDate(to)}`
          : 'for all dates';
  const report = useInventoryReport({
    from,
    to,
    categoryId: list.filters.categoryId,
    productId: list.filters.productId,
    supplierId: list.filters.supplierId,
    dispatcherId: list.filters.dispatcherId,
    toBranchId: list.filters.toBranchId === OWN_STOCK ? undefined : list.filters.toBranchId,
  });
  const categories = categoriesApi.useOptions();
  const products = productsApi.useOptions();
  const suppliers = suppliersApi.useOptions({ type: 'supplier' });
  const dispatchers = suppliersApi.useOptions({ type: 'dispatcher' });
  const inWarehouse = useInWarehouse();
  const sentTo = useGetStockOutReportQuery({ page: 1, pageSize: 1 }, { skip: !inWarehouse });
  const branches = sentTo.data?.meta?.summary?.destinations ?? [];
  const targetBranch = branches.find((b) => b.id === list.filters.toBranchId);
  const ownStock = inWarehouse && list.filters.toBranchId === OWN_STOCK;
  const perBranch = Boolean(report.data?.perBranch);
  const clinic = getRegion().clinic;
  const showOptions = SHOW.filter((o) => clinic || !CLINIC_ONLY_SHOW.has(o.value));
  const show = showOptions.find((o) => o.value === list.filters.show);
  const bookedOnly = show?.value === 'booked';
  const baseColumns = ownStock
    ? OWN_STOCK_COLUMNS
    : targetBranch
      ? BRANCH_COLUMNS
      : perBranch
        ? SUPER_ADMIN_COLUMNS
        : clinic
          ? QUANTITY_COLUMNS
          : ONE_BRANCH_COLUMNS;
  const columns = columnsFor(bookedOnly ? [BOOKED_COLUMN, ...baseColumns] : baseColumns, { from, to });
  const month = list.filters.from?.slice(0, 7) ?? '';
  const history = (productId: string) => void navigate(`/stock/${productId}${rangeQuery({ from, to })}`);

  const shown = (report.data?.rows ?? []).filter((r) => !show || show.keep(r));
  const totals = report.data
    ? show
      ? (Object.fromEntries(
          Object.keys(report.data.totals).map((key) => [
            key,
            String(shown.reduce((sum, r) => sum + (Number(r[key as QuantityKey]) || 0), 0)),
          ]),
        ) as InventoryReport['totals'])
      : report.data.totals
    : null;
  const rows: ReportRow[] =
    shown.length && totals
      ? [
          ...shown.map((r, index) => ({ ...r, serial: index + 1 })),
          {
            productId: 'total',
            name: 'Total',
            categoryName: null,
            ...totals,
            branches: [],
            isTotal: true,
          },
        ]
      : [];

  return (
    <>
      <PageHeader
        title="Inventory report"
        description={
          ownStock
            ? `The Super Admin stock itself: what came in, what went to the branches, what was written off and what is left here, ${period}. Stock that goes out shows with a minus.`
            : targetBranch
              ? `Stock sent to ${targetBranch.name}, sold there and left there, ${period}. Stock that goes out shows with a minus.`
              : perBranch
                ? `What came in, what went to the branches, what they sold and got back, and what they hold now, ${period}. Stock that goes out shows with a minus. Click a row to see each branch.`
                : `Stock in, stock out, sales and total stock, ${period}. Stock that goes out shows with a minus. Click a product for its full history.`
        }
        actions={<PrintButton />}
      />
      <style>{'@page { size: A4 landscape; margin: 8mm; }'}</style>
      <div className="print:[&_table]:text-[9px] print:[&_td]:px-1.5 print:[&_td]:py-1 print:[&_th]:px-1.5">
        <DataTable
          columns={columns}
          data={report.data ? rows : undefined}
          list={list}
          clientPagination
          searchable={false}
          pinnedRow={(r) => Boolean(r.isTotal)}
          isLoading={report.isLoading}
          isFetching={report.isFetching}
          error={report.error}
          onRetry={() => void report.refetch()}
          getRowId={(r) => r.productId}
          onRowClick={(r) => {
            if (r.isTotal) return;
            if (perBranch && !targetBranch && !ownStock) setSplit(r);
            else history(r.productId);
          }}
          rowClassName={(r) => (r.isTotal ? 'bg-muted/50 font-semibold hover:bg-muted/50' : undefined)}
          exportFileName={
            from || to ? `inventory-report-${from ?? 'start'}-to-${to ?? 'today'}` : 'inventory-report-all'
          }
          emptyTitle={
            bookedOnly
              ? 'No booked orders waiting'
              : show
                ? `No product matches "${show.label}"`
                : 'No stock in this period'
          }
          toolbar={
            <>
              <Input
                type="month"
                aria-label="Month"
                className="h-9 w-40"
                value={month}
                onChange={(e) => {
                  if (!e.target.value) return;
                  const first = new Date(`${e.target.value}-01T00:00:00`);
                  list.setFilters({ from: isoDate(startOfMonth(first)), to: isoDate(endOfMonth(first)) });
                }}
              />
              <DateRangeFilter list={list} placeholder="All dates" />
              <FilterSelect
                list={list}
                name="show"
                allLabel="Show: every product"
                className="w-56"
                options={showOptions.map(({ value, label }) => ({ value, label }))}
              />
              {inWarehouse ? (
                <FilterSelect
                  list={list}
                  name="toBranchId"
                  allLabel="All branches"
                  className="w-56"
                  options={[
                    { value: OWN_STOCK, label: 'Super Admin Stock (Main Warehouse)' },
                    ...branches.map((b) => ({ value: b.id, label: b.name })),
                  ]}
                />
              ) : null}
              <FilterSelect
                list={list}
                name="supplierId"
                allLabel="All suppliers"
                className="w-44"
                options={(suppliers.data ?? []).map((s) => ({ value: s.id, label: s.name }))}
              />
              <FilterSelect
                list={list}
                name="dispatcherId"
                allLabel="All dispatchers"
                className="w-44"
                options={(dispatchers.data ?? []).map((s) => ({ value: s.id, label: s.name }))}
              />
              <FilterSelect
                list={list}
                name="categoryId"
                allLabel="All categories"
                className="w-44"
                options={(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
              />
              <FilterSelect
                list={list}
                name="productId"
                allLabel="All products"
                className="w-48"
                options={(products.data ?? []).map((p) => ({ value: p.id, label: p.name }))}
              />
            </>
          }
        />
      </div>
      <BranchSplitSheet
        row={split}
        onClose={() => setSplit(null)}
        onHistory={() => split && history(split.productId)}
      />
    </>
  );
}

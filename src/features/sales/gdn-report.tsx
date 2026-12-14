import { addDays, addMonths, endOfMonth, parseISO } from 'date-fns';
import {
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  Undo2,
  PackagePlus,
  Printer,
  Download,
  Store,
  Truck,
  XCircle,
  LayoutList,
  Table2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { EmptyState } from '@/components/shared/empty-state';
import { PageNumbers } from '@/components/shared/page-numbers';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge, type Tone } from '@/components/shared/status-badge';
import { TruncatedText } from '@/components/shared/truncated-text';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useAuth } from '@/lib/auth/auth-context';
import { useBranchOptions } from '@/lib/auth/branches';
import { formatAmount, formatCount, formatDate, formatDateTime, formatMoney, isoDate } from '@/lib/format';
import { downloadXlsx, type CellValue } from '@/lib/xlsx';
import { REASON_LABELS } from '@/features/returns/constants';
import { replacementState } from '@/features/returns/labels-cell';
import { cn } from '@/lib/utils';
import logo from '@/assets/logo-hd.png';
import {
  useGdnReport,
  useGdnStock,
  type GdnOrder,
  type GdnOrderStatus,
  type GdnReportType,
  type GdnStock,
} from '@redux/features/sales';

type View = 'all' | GdnOrderStatus;

const PALETTE = 8;
const PAGE_SIZES = [10, 20, 50, 100];

const ALL_PRODUCTS = '__all__';

const TOGGLE_LABELS: Record<GdnReportType, string> = { online: 'Online', office: 'Office', all: 'All' };

const TYPES: Record<GdnReportType, string> = {
  online: 'Online orders',
  office: 'Office sales',
  all: 'Online + office',
};

const PAYMENT: Record<string, { label: string; tone: Tone }> = {
  paid: { label: 'Paid', tone: 'success' },
  partial: { label: 'Partly paid', tone: 'warning' },
  unpaid: { label: 'Unpaid', tone: 'danger' },
};

const STATUS_ORDER: Record<GdnOrderStatus, number> = { dispatched: 0, pending: 1, cancelled: 2 };

const shift = (date: string, days: number) => isoDate(addDays(parseISO(date), days));
const shiftMonth = (month: string, by: number) => isoDate(addMonths(parseISO(`${month}-01`), by)).slice(0, 7);
type Mode = 'day' | 'month' | 'range';
const MODES: Record<Mode, string> = { day: 'Day', month: 'Month', range: 'Date range' };

const dayColor = (date: string) => {
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
  return `var(--booked-${(((day % PALETTE) + PALETTE) % PALETTE) + 1})`;
};

const tint = (date: string, percent: number): CSSProperties => ({
  backgroundColor: `color-mix(in oklch, ${dayColor(date)} ${percent}%, transparent)`,
});

const ago = (days: number) => (days === 0 ? 'Booked today' : days === 1 ? '1 day ago' : `${days} days ago`);

function Kpi({
  label,
  value,
  hint,
  icon: Icon,
  accent,
}: {
  label: string;
  value: number;
  hint: ReactNode;
  icon: LucideIcon;
  accent: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-xs print:shadow-none">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className={cn('flex size-7 items-center justify-center rounded-lg', accent)}>
          <Icon className="size-4" />
        </span>
        {label}
      </div>
      <div className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{formatCount(value)}</div>
      <div className="mt-1 text-xs text-muted-foreground">{hint}</div>
    </div>
  );
}

function BookedChip({ date, reportDate }: { date: string; reportDate: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-foreground"
      style={tint(date, 18)}
    >
      <span className="size-2 rounded-full" style={{ backgroundColor: dayColor(date) }} />
      {date === reportDate ? 'Today' : formatDate(date, 'EEE dd MMM')}
    </span>
  );
}

function Status({ order }: { order: GdnOrder }) {
  if (order.saleType === 'office')
    return (
      <div className="space-y-0.5">
        <span className="inline-flex items-center gap-1 text-sm font-semibold text-success">
          <Store className="size-4" />
          Handed over
        </span>
        <div className="text-xs text-muted-foreground tabular-nums">{order.gdnNo ?? '—'}</div>
      </div>
    );
  if (order.status === 'dispatched')
    return (
      <div className="space-y-0.5">
        <span className="inline-flex items-center gap-1 text-sm font-semibold text-success">
          <CheckCircle2 className="size-4" />
          Dispatched
        </span>
        <div className="text-xs text-muted-foreground tabular-nums">{order.gdnNo ?? '—'}</div>
      </div>
    );
  if (order.status === 'cancelled')
    return (
      <span className="inline-flex items-center gap-1 text-sm font-semibold text-destructive">
        <XCircle className="size-4" />
        Cancelled
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-sm font-semibold text-warning-soft-foreground">
      <Clock className="size-4" />
      Waiting
    </span>
  );
}

function OrderSheet({ order, onClose }: { order: GdnOrder | null; onClose: () => void }) {
  const pay = order
    ? (PAYMENT[order.paymentStatus] ?? { label: order.paymentStatus, tone: 'neutral' as Tone })
    : null;
  const pieces = order ? order.items.reduce((sum, i) => sum + Number(i.qty), 0) : 0;
  return (
    <Sheet open={order !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-lg">
        {order ? (
          <>
            <SheetHeader className="border-b">
              <SheetTitle>{order.invoiceNo}</SheetTitle>
              <SheetDescription>
                {order.saleType === 'office' ? 'Office sale' : 'Online order'}
                {order.bookedAt ? ` · ${order.bookedAt.name ?? order.bookedAt.code}` : ''}
              </SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 text-sm">
              <dl className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-3 gap-y-2">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <Status order={order} />
                  {order.returned ? <div className="mt-1 text-xs text-muted-foreground">Returned</div> : null}
                </dd>
                <dt className="text-muted-foreground">GDN</dt>
                <dd className="font-mono text-xs">{order.gdnNo ?? '—'}</dd>
                <dt className="text-muted-foreground">Entered</dt>
                <dd>{formatDateTime(order.enteredAt)}</dd>
                <dt className="text-muted-foreground">Cash received</dt>
                <dd className="tabular-nums">{formatMoney(order.received)}</dd>
                <dt className="text-muted-foreground">Dispatched</dt>
                <dd>
                  {order.dispatchedOn ? formatDate(order.dispatchedOn) : 'Not yet'}
                  <div className="text-xs text-muted-foreground">
                    {order.waitingDays === 0
                      ? 'Same day as the sale'
                      : `${order.waitingDays} day${order.waitingDays === 1 ? '' : 's'} after the sale`}
                  </div>
                </dd>
                <dt className="text-muted-foreground">Customer</dt>
                <dd>
                  {order.customer.name ?? '—'}
                  {order.customer.phone ? (
                    <div className="text-xs text-muted-foreground">{order.customer.phone}</div>
                  ) : null}
                </dd>
                <dt className="text-muted-foreground">City</dt>
                <dd>{order.city ?? '—'}</dd>
              </dl>
              <section className="space-y-2">
                <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Items ({order.items.length})
                </h4>
                <table className="w-full overflow-hidden rounded-lg border text-sm">
                  <thead className="bg-muted/40 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Product</th>
                      <th className="px-3 py-2 text-right font-medium">Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {order.items.map((item, index) => (
                      <tr key={`${item.name}-${index}`}>
                        <td className="px-3 py-2">{item.name}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{item.qty}</td>
                      </tr>
                    ))}
                    <tr className="bg-muted/40 font-semibold">
                      <td className="px-3 py-2">Total pieces</td>
                      <td className="px-3 py-2 text-right tabular-nums">{pieces}</td>
                    </tr>
                  </tbody>
                </table>
              </section>
              <section className="space-y-2">
                <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Payment
                </h4>
                <dl className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-3 gap-y-2 rounded-lg border p-3">
                  <dt className="text-muted-foreground">Amount</dt>
                  <dd className="text-right tabular-nums">{formatMoney(order.total)}</dd>
                  <dt className="text-muted-foreground">Received</dt>
                  <dd className="text-right tabular-nums">{formatMoney(order.received)}</dd>
                  <dt className="text-muted-foreground">Remaining</dt>
                  <dd
                    className={cn(
                      'text-right tabular-nums',
                      Number(order.remaining) > 0 && 'font-medium text-destructive',
                    )}
                  >
                    {formatMoney(order.remaining)}
                  </dd>
                  <dt className="text-muted-foreground">Status</dt>
                  <dd className="text-right">
                    {pay ? <StatusBadge tone={pay.tone}>{pay.label}</StatusBadge> : null}
                  </dd>
                </dl>
              </section>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

const STOCK_COLUMNS: { key: keyof GdnStock['totals']; label: string; outgoing?: boolean }[] = [
  { key: 'opening', label: 'Opening stock' },
  { key: 'stockIn', label: 'Stock in' },
  { key: 'gdnOut', label: 'Out by GDN', outgoing: true },
  { key: 'returned', label: 'Returned' },
  { key: 'otherOut', label: 'Sent / written off', outgoing: true },
  { key: 'closing', label: 'Closing stock' },
];

function StockView({
  stock,
  isLoading,
  periodName,
}: {
  stock?: GdnStock;
  isLoading: boolean;
  periodName: string;
}) {
  if (isLoading) return <Skeleton className="h-80 w-full" />;
  if (!stock || stock.products.length === 0)
    return (
      <div className="rounded-xl border bg-card">
        <EmptyState title="No stock moved" description={`Nothing came in or went out ${periodName}.`} />
      </div>
    );
  const cell = (value: string, outgoing?: boolean) => (
    <span className={cn(outgoing && Number(value) > 0 && 'text-destructive')}>
      {outgoing && Number(value) > 0 ? `−${formatCount(Number(value))}` : formatCount(Number(value))}
    </span>
  );
  return (
    <section className="overflow-hidden rounded-xl border bg-card shadow-xs print:rounded-none print:border-0 print:shadow-none">
      <div className="border-b p-4 text-xs text-muted-foreground print:hidden">
        Opening stock + stock in − out by GDN + returned − sent / written off = closing stock. The closing
        stock of one day is the opening stock of the next.
      </div>
      <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="w-14 px-4 py-2 text-left font-medium">Sr.</th>
              <th className="px-4 py-2 text-left font-medium">Product</th>
              {STOCK_COLUMNS.map((c) => (
                <th key={c.key} className="px-4 py-2 text-right font-medium whitespace-nowrap">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {stock.products.map((row, index) => (
              <tr key={row.name}>
                <td className="px-4 py-2 text-muted-foreground tabular-nums">{index + 1}</td>
                <td className="px-4 py-2 font-medium">{row.name}</td>
                {STOCK_COLUMNS.map((c) => (
                  <td
                    key={c.key}
                    className={cn(
                      'px-4 py-2 text-right tabular-nums',
                      c.key === 'closing' && 'font-semibold',
                    )}
                  >
                    {cell(row[c.key], c.outgoing)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t bg-muted/50 font-semibold">
              <td className="px-4 py-2" colSpan={2}>
                Total
              </td>
              {STOCK_COLUMNS.map((c) => (
                <td key={c.key} className="px-4 py-2 text-right tabular-nums">
                  {cell(stock.totals[c.key], c.outgoing)}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

export function GdnReportPage() {
  const [params, setParams] = useSearchParams();
  const today = isoDate();
  const date = params.get('date') ?? today;
  const month = params.get('month') ?? today.slice(0, 7);
  const rangeFrom = params.get('from');
  const rangeTo = params.get('to');
  const modeParam = params.get('mode');
  const mode: Mode = modeParam === 'month' || modeParam === 'range' ? modeParam : 'day';
  const monthEnd = isoDate(endOfMonth(parseISO(`${month}-01`)));
  const from = mode === 'month' ? `${month}-01` : mode === 'range' ? (rangeFrom ?? today) : date;
  const to =
    mode === 'month'
      ? monthEnd < today
        ? monthEnd
        : today
      : mode === 'range'
        ? (rangeTo ?? rangeFrom ?? today)
        : date;
  const single = from === to;
  const periodName = single
    ? formatDate(from, 'EEEE, dd MMMM yyyy')
    : mode === 'month'
      ? formatDate(from, 'MMMM yyyy')
      : `${formatDate(from, 'dd MMM yyyy')} – ${formatDate(to, 'dd MMM yyyy')}`;
  const { isSuperAdmin, branchId: currentBranch } = useAuth();
  const branches = useBranchOptions(isSuperAdmin);
  const choices = (branches.data ?? []).filter((b) => b.kind !== 'warehouse');
  const dispatchBranch = choices.find((b) => b.kind === 'dispatch');
  const current = choices.find((b) => b.id === currentBranch);
  const onDispatch = current?.kind === 'dispatch';
  const picked = isSuperAdmin
    ? onDispatch
      ? current.id
      : (params.get('branch') ?? dispatchBranch?.id ?? current?.id)
    : undefined;
  const typeParam = params.get('type');
  const type: GdnReportType = isSuperAdmin
    ? typeParam === 'office' || typeParam === 'online'
      ? typeParam
      : 'all'
    : 'online';
  const enteredOn = params.get('entered') ?? undefined;
  const layout = params.get('layout') === 'stock' ? 'stock' : 'gdn';
  const ready = (!isSuperAdmin || Boolean(picked)) && from <= to;
  const report = useGdnReport(from, to, type, picked, ready && layout === 'gdn', {
    from: enteredOn,
    to: enteredOn,
  });
  const stock = useGdnStock(
    { from, to, type, ...(picked ? { branchId: picked } : {}) },
    ready && layout === 'stock',
  );
  const data = report.data;
  const [view, setView] = useState<View>('all');
  const [day, setDay] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [opened, setOpened] = useState<GdnOrder | null>(null);
  const product = params.get('product');
  const returnsView = params.get('returns');

  const setParam = (key: string, value: string | null) =>
    setParams(
      (current) => {
        const copy = new URLSearchParams(current);
        if (value === null) copy.delete(key);
        else copy.set(key, value);
        return copy;
      },
      { replace: true },
    );

  const go = (next: string) => {
    setDay(null);
    setPage(1);
    setParam('date', next === today ? null : next);
  };
  const setMany = (values: Record<string, string | null>) => {
    setDay(null);
    setPage(1);
    setParams(
      (current) => {
        const copy = new URLSearchParams(current);
        for (const [key, value] of Object.entries(values)) {
          if (value === null) copy.delete(key);
          else copy.set(key, value);
        }
        return copy;
      },
      { replace: true },
    );
  };

  const pieces = (list: GdnOrder[]) =>
    list.reduce((sum, o) => sum + o.items.reduce((n, i) => n + Number(i.qty), 0), 0);
  const products = [...new Set((data?.orders ?? []).flatMap((o) => o.items.map((i) => i.name)))].sort(
    (a, b) => a.localeCompare(b),
  );
  const orders = [...(data?.orders ?? [])]
    .filter((o) => !product || o.items.some((i) => i.name === product))
    .filter((o) => (returnsView === 'returned' ? o.returned : returnsView === 'normal' ? !o.returned : true))
    .sort(
      (a, b) =>
        (a.dispatchedOn ?? '').localeCompare(b.dispatchedOn ?? '') ||
        a.date.localeCompare(b.date) ||
        STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
        a.invoiceNo.localeCompare(b.invoiceNo),
    );
  const days = [...new Set(orders.map((o) => o.date))];
  const byDay = days.map((d) => {
    const mine = orders.filter((o) => o.date === d);
    return {
      date: d,
      sent: mine.filter((o) => o.status === 'dispatched').length,
      waiting: mine.filter((o) => o.status === 'pending').length,
      cancelled: mine.filter((o) => o.status === 'cancelled').length,
    };
  });
  const count = (v: View) => orders.filter((o) => v === 'all' || o.status === v).length;
  const srOf = new Map(orders.map((o, i) => [o.id, i + 1]));
  const rows = orders
    .filter((o) => (view === 'all' || o.status === view) && (!day || o.date === day))
    .reverse();
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const pageNow = Math.min(page, pages);
  const onPage = (index: number) => Math.floor(index / pageSize) + 1 === pageNow;
  const exportExcel = () => {
    if (!data) return;
    const exportOrders = orders.filter((o) => o.status === 'dispatched' && (!day || o.date === day));
    const xdate = (iso: string | null | undefined) => (iso ? new Date(`${iso}T00:00:00`) : null);
    const money = (value: string | number | null | undefined) =>
      value === null || value === undefined ? null : Number(value);
    const typeOf = (o: GdnOrder) => (o.saleType === 'office' ? 'Office' : 'Online');
    const stateOf = (o: GdnOrder) =>
      (o.saleType === 'office'
        ? 'Handed over'
        : o.status === 'dispatched'
          ? 'Dispatched'
          : o.status === 'cancelled'
            ? 'Cancelled'
            : 'Waiting') + (o.returned ? ' · returned' : '');
    const lineCells = (line: {
      product: string;
      labels: string[];
      qty: number | null;
      unitPrice: number | null;
      discount: number | null;
      actual: number | null;
    }): CellValue[] => [
      line.product,
      line.labels.join(', ') || null,
      line.qty,
      line.unitPrice,
      line.discount,
      line.actual,
    ];
    const stack = (head: CellValue[], lines: CellValue[][], tail: CellValue[]) => {
      const blankHead = head.map(() => null);
      const blankTail = tail.map(() => null);
      const body = lines.length ? lines : [[null, null, null, null, null, null]];
      return body.map((line, i) => [
        ...(i === 0 ? head : blankHead),
        ...line,
        ...(i === 0 ? tail : blankTail),
      ]);
    };
    const orderRows = (o: GdnOrder, index: number): CellValue[][] => {
      const lines = (o.lines ?? []).map((l) =>
        lineCells({
          product: l.name,
          labels: l.labels,
          qty: Number(l.qty),
          unitPrice: money(l.unitPrice),
          discount: money(l.discount),
          actual: money(l.lineTotal),
        }),
      );
      if (Number(o.saleDiscount ?? 0) > 0) {
        lines.push(
          lineCells({
            product: 'Sale discount',
            labels: [],
            qty: null,
            unitPrice: null,
            discount: money(o.saleDiscount),
            actual: -Number(o.saleDiscount),
          }),
        );
      }
      const unitOf = (productId: string, name: string) => {
        const line =
          (o.lines ?? []).find((l) => l.productId === productId) ??
          (o.lines ?? []).find((l) => l.name === name);
        return line && Number(line.qty) ? Number(line.lineTotal) / Number(line.qty) : null;
      };
      const sale = stack(
        [
          index + 1,
          xdate(o.date),
          'Sale',
          o.invoiceNo,
          o.gdnNo,
          typeOf(o),
          o.customer.name,
          o.bookedAt?.name ?? o.bookedAt?.code ?? null,
          null,
        ],
        lines,
        [
          money(o.received),
          money(o.remaining),
          (PAYMENT[o.paymentStatus] ?? { label: o.paymentStatus }).label,
          xdate(o.lastPaidOn),
          stateOf(o),
          xdate(o.dispatchedOn),
          o.waitingDays,
        ],
      );
      const replaced = (o.replacements ?? []).flatMap((r) =>
        stack(
          [
            null,
            xdate(r.date),
            'Replacement',
            r.replacementNo,
            null,
            typeOf(o),
            o.customer.name,
            null,
            REASON_LABELS[r.reason as keyof typeof REASON_LABELS] ?? r.reason,
          ],
          (r.lines ?? []).map((l) => {
            const unit = unitOf(l.productId, l.name);
            return lineCells({
              product: l.name,
              labels: l.labels,
              qty: Number(l.qty),
              unitPrice: unit === null ? null : Math.round(unit * 100) / 100,
              discount: null,
              actual: unit === null ? null : Math.round(unit * Number(l.qty) * 100) / 100,
            });
          }),
          [null, null, null, null, replacementState(r.status), xdate(r.sentOn), null],
        ),
      );
      return [...sale, ...replaced, []];
    };
    downloadXlsx(
      [
        [`GDN report · ${data.branch.name} · ${periodName}`],
        [],
        [
          'Sr.',
          'Booked on',
          'Entry',
          'Order',
          'GDN',
          'Type',
          'Customer',
          'Booked at',
          'Reason',
          'Product',
          'Labels',
          'Qty',
          'Unit price',
          'Discount',
          'Actual amount',
          'Received',
          'Remaining',
          'Payment',
          'Last payment on',
          single ? 'Today' : 'Status',
          'Dispatched on',
          'Days since booking',
        ],
        ...exportOrders.flatMap(orderRows),
      ],
      single ? `gdn-report-${from}` : `gdn-report-${from}-to-${to}`,
      'GDN',
    );
  };
  const counted = rows;
  const returnedCount = rows.filter((o) => o.returned).length;
  const total = counted.reduce((sum, o) => sum + Number(o.total), 0);
  const received = counted.reduce((sum, o) => sum + Number(o.received), 0);
  const remaining = counted.reduce((sum, o) => sum + Number(o.remaining), 0);
  const next = formatDate(shift(to, 1), 'dd MMM');
  const amount = (list: GdnOrder[]) => list.reduce((sum, o) => sum + Number(o.total), 0);
  const earlier = orders.filter((o) => o.fromBefore);
  const fresh = orders.filter((o) => !o.fromBefore);
  const sent = orders.filter((o) => o.status === 'dispatched');
  const left = orders.filter((o) => o.status === 'pending');
  const s = data
    ? {
        opening: earlier.length,
        openingAmount: amount(earlier),
        newOrders: fresh.length,
        newAmount: amount(fresh),
        dispatched: sent.length,
        office: sent.filter((o) => o.saleType === 'office').length,
        dispatchedFromOpening: sent.filter((o) => o.fromBefore).length,
        dispatchedFromNew: sent.filter((o) => !o.fromBefore).length,
        cancelled: orders.filter((o) => o.status === 'cancelled').length,
        closing: left.length,
      }
    : null;
  const units = (o: GdnOrder) =>
    o.items.filter((i) => i.name === product).reduce((sum, i) => sum + Number(i.qty), 0);

  const tabs: { key: View; label: string }[] = [
    { key: 'all', label: 'All orders' },
    { key: 'dispatched', label: single ? 'Dispatched today' : 'Dispatched' },
    { key: 'pending', label: 'Still waiting' },
    ...(count('cancelled') ? [{ key: 'cancelled' as const, label: 'Cancelled' }] : []),
  ];

  return (
    <div className="space-y-6 [-webkit-print-color-adjust:exact] [print-color-adjust:exact] print:space-y-3">
      <style>{'@media print { @page { size: A4 landscape; margin: 10mm; } }'}</style>
      <PageHeader
        className="print:hidden"
        title="GDN report"
        description="One view of the day: every online order that was waiting or booked, what went out and what is still waiting, and for a branch the office sales handed over at the counter. Each booking day has its own colour, so an old order dispatched today shows the colour of the day it was booked."
      />
      <div className="-mt-2 flex flex-wrap items-center gap-2 print:hidden">
        {isSuperAdmin ? (
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={type}
            onValueChange={(v) => v && setParam('type', v === 'all' ? null : v)}
            aria-label="Sales to show"
          >
            {(Object.keys(TYPES) as GdnReportType[]).map((key) => (
              <ToggleGroupItem
                key={key}
                value={key}
                className="h-9 px-3 text-sm data-[state=on]:border-primary data-[state=on]:bg-primary-soft data-[state=on]:text-primary-soft-foreground"
              >
                {TOGGLE_LABELS[key]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        ) : null}
        {products.length ? (
          <Select
            value={product ?? ALL_PRODUCTS}
            onValueChange={(v) => setParam('product', v === ALL_PRODUCTS ? null : v)}
          >
            <SelectTrigger className="w-48" aria-label="Product">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_PRODUCTS}>All products</SelectItem>
              {products.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        <Select
          value={returnsView ?? 'all'}
          onValueChange={(v) => setParam('returns', v === 'all' ? null : v)}
        >
          <SelectTrigger className="w-44" aria-label="Returns">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All orders</SelectItem>
            <SelectItem value="normal">Without returns</SelectItem>
            <SelectItem value="returned">Returned only</SelectItem>
          </SelectContent>
        </Select>
        {isSuperAdmin && choices.length && !onDispatch ? (
          <Select value={picked ?? ''} onValueChange={(id) => setParam('branch', id)}>
            <SelectTrigger className="w-48" aria-label="Branch">
              <SelectValue placeholder="Choose branch" />
            </SelectTrigger>
            <SelectContent>
              {choices.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.name}
                  {b.kind === 'dispatch' ? ' (dispatch)' : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={mode}
          onValueChange={(v) => v && setMany({ mode: v === 'day' ? null : v })}
          aria-label="Period"
        >
          {(Object.keys(MODES) as Mode[]).map((key) => (
            <ToggleGroupItem
              key={key}
              value={key}
              className="h-9 px-3 text-sm data-[state=on]:border-primary data-[state=on]:bg-primary-soft data-[state=on]:text-primary-soft-foreground"
            >
              {MODES[key]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {mode === 'month' ? (
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous month"
              onClick={() => setMany({ month: shiftMonth(month, -1) })}
            >
              <ChevronLeft />
            </Button>
            <Input
              type="month"
              className="w-40"
              value={month}
              max={today.slice(0, 7)}
              onChange={(e) => e.target.value && setMany({ month: e.target.value })}
              aria-label="Report month"
            />
            <Button
              variant="outline"
              size="icon"
              aria-label="Next month"
              disabled={month >= today.slice(0, 7)}
              onClick={() => setMany({ month: shiftMonth(month, 1) })}
            >
              <ChevronRight />
            </Button>
          </div>
        ) : null}
        {mode === 'range' ? (
          <div className="flex items-center gap-1">
            <Input
              type="date"
              className="w-40"
              value={from}
              max={to}
              onChange={(e) => e.target.value && setMany({ from: e.target.value, to })}
              aria-label="From"
            />
            <span className="text-sm text-muted-foreground">to</span>
            <Input
              type="date"
              className="w-40"
              value={to}
              min={from}
              max={today}
              onChange={(e) => e.target.value && setMany({ from, to: e.target.value })}
              aria-label="To"
            />
          </div>
        ) : null}
        <div className={cn('flex items-center gap-1', mode !== 'day' && 'hidden')}>
          <Button variant="outline" size="icon" aria-label="Previous day" onClick={() => go(shift(date, -1))}>
            <ChevronLeft />
          </Button>
          <Input
            type="date"
            className="w-40"
            value={date}
            max={today}
            onChange={(e) => e.target.value && go(e.target.value)}
            aria-label="Report date"
          />
          <Button
            variant="outline"
            size="icon"
            aria-label="Next day"
            disabled={date >= today}
            onClick={() => go(shift(date, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
        {mode === 'day' && date !== today ? (
          <Button variant="ghost" onClick={() => go(today)}>
            Today
          </Button>
        ) : null}
        {layout === 'gdn' ? (
          <div className="flex items-center gap-1">
            <Input
              type="date"
              className="w-40"
              value={enteredOn ?? ''}
              max={today}
              onChange={(e) => setMany({ entered: e.target.value || null })}
              aria-label="Entered on"
              title="Only orders entered on this day"
            />
            {enteredOn ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Clear entered day"
                onClick={() => setMany({ entered: null })}
              >
                <X />
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">Entered on</span>
            )}
          </div>
        ) : null}
        <ToggleGroup
          type="single"
          variant="outline"
          className="ml-auto"
          value={layout}
          onValueChange={(v) => v && setParam('layout', v === 'stock' ? 'stock' : null)}
          aria-label="Report view"
        >
          <ToggleGroupItem value="gdn" className="h-9 px-3" aria-label="GDN view" title="GDN view">
            <LayoutList />
          </ToggleGroupItem>
          <ToggleGroupItem value="stock" className="h-9 px-3" aria-label="Stock view" title="Stock view">
            <Table2 />
          </ToggleGroupItem>
        </ToggleGroup>
        <Button
          variant="outline"
          onClick={exportExcel}
          disabled={layout !== 'gdn' || !data || rows.length === 0}
        >
          <Download />
          Excel
        </Button>
        <Button onClick={() => window.print()} disabled={layout === 'gdn' ? !data : !stock.data}>
          <Printer />
          Print
        </Button>
      </div>

      {layout === 'stock' ? (
        <StockView stock={stock.data} isLoading={stock.isLoading} periodName={periodName} />
      ) : report.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      ) : !data || !s ? (
        <div className="rounded-xl border bg-card">
          <EmptyState
            title="Report not available"
            description={report.error instanceof Error ? report.error.message : 'Try again in a moment.'}
          />
        </div>
      ) : (
        <>
          <div className="hidden items-center justify-between border-b pb-2 print:flex">
            <img src={logo} alt="Dr Shawana DSM" className="h-9 w-auto" />
            <div className="text-right">
              <div className="text-base font-semibold">
                GDN {single ? 'day-end ' : ''}report · {data.branch.name} · {TYPES[data.type]}
              </div>
              <div className="text-xs">
                {periodName}
                {product ? ` · ${product}` : ''} · {s.opening} from earlier days + {s.newOrders} booked ·{' '}
                {s.dispatched} dispatched · {s.closing} still waiting
                {returnedCount ? ` · ${returnedCount} returned` : ''}
              </div>
            </div>
          </div>
          <div
            className={cn(
              'flex flex-wrap items-center gap-2 text-sm text-muted-foreground print:hidden',
              !product && 'hidden',
            )}
          >
            {product ? (
              <>
                <StatusBadge tone="info">Orders with {product}</StatusBadge>
                <button
                  type="button"
                  className="text-xs font-medium text-primary hover:underline"
                  onClick={() => setParam('product', null)}
                >
                  Show all products
                </button>
              </>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 print:hidden">
            <Kpi
              label={single ? 'Waiting from earlier days' : 'Waiting from before'}
              value={s.opening}
              hint={
                s.opening
                  ? `Left over at the start of ${single ? 'the day' : 'the period'} · ${formatMoney(s.openingAmount)}`
                  : 'Nothing was left over'
              }
              icon={History}
              accent="bg-warning-soft text-warning-soft-foreground"
            />
            <Kpi
              label={single ? 'Booked today' : 'Booked in the period'}
              value={s.newOrders}
              hint={s.newOrders ? formatMoney(s.newAmount) : 'No new order'}
              icon={PackagePlus}
              accent="bg-info-soft text-info-soft-foreground"
            />
            <Kpi
              label={single ? 'Dispatched today' : 'Dispatched in the period'}
              value={s.dispatched}
              hint={
                s.dispatched
                  ? s.office === s.dispatched
                    ? `${s.office} handed over at the counter`
                    : `${s.dispatchedFromOpening} from earlier days · ${s.dispatchedFromNew - s.office} booked ${single ? 'today' : 'in the period'}${s.office ? ` · ${s.office} at the counter` : ''}`
                  : 'Nothing went out'
              }
              icon={Truck}
              accent="bg-success-soft text-success-soft-foreground"
            />
            <Kpi
              label={single ? 'Still waiting tonight' : 'Still waiting at the end'}
              value={s.closing}
              hint={
                s.closing
                  ? `Moves to ${next}${s.cancelled ? ` · ${s.cancelled} cancelled${single ? ' today' : ''}` : ''}`
                  : s.cancelled
                    ? `All cleared · ${s.cancelled} cancelled${single ? ' today' : ''}`
                    : 'All cleared'
              }
              icon={CalendarClock}
              accent="bg-neutral-soft text-neutral-soft-foreground"
            />
          </div>

          {orders.length === 0 ? (
            <div className="rounded-xl border bg-card">
              <EmptyState
                title={
                  product
                    ? `No order with ${product} ${single ? 'on this day' : 'in this period'}`
                    : `No ${TYPES[data.type].toLowerCase()} ${single ? 'on this day' : 'in this period'}`
                }
                description={
                  data.branch.dispatch || !dispatchBranch || data.type !== 'online'
                    ? `Nothing was waiting, booked or sent at ${data.branch.name}.`
                    : `Nothing at ${data.branch.name}. Online orders are sent by ${dispatchBranch.name}; choose it above.`
                }
              />
            </div>
          ) : (
            <section className="overflow-hidden rounded-xl border bg-card shadow-xs print:overflow-visible print:rounded-none print:border-0 print:shadow-none">
              <div className="space-y-3 border-b p-4 print:hidden">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold">Orders by booking day</h2>
                  <span className="text-xs text-muted-foreground print:hidden">
                    Click a day to see only its orders
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {byDay.map((d) => {
                    const on = day === d.date;
                    return (
                      <button
                        key={d.date}
                        type="button"
                        onClick={() => {
                          setDay(on ? null : d.date);
                          setPage(1);
                        }}
                        aria-pressed={on}
                        className={cn(
                          'flex min-w-40 items-center gap-3 rounded-lg border px-3 py-2 text-left transition-shadow hover:shadow-sm',
                          on && 'ring-2 ring-ring',
                          day && !on && 'opacity-50',
                        )}
                        style={{ borderLeft: `4px solid ${dayColor(d.date)}`, ...tint(d.date, 8) }}
                      >
                        <div>
                          <div className="text-sm font-semibold">
                            {single && d.date === from ? 'Booked today' : formatDate(d.date, 'EEE dd MMM')}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {d.sent ? <span className="font-medium text-success">{d.sent} sent</span> : null}
                            {d.sent && (d.waiting || d.cancelled) ? ' · ' : ''}
                            {d.waiting ? (
                              <span className="font-medium text-warning-soft-foreground">
                                {d.waiting} waiting
                              </span>
                            ) : null}
                            {d.waiting && d.cancelled ? ' · ' : ''}
                            {d.cancelled ? (
                              <span className="text-destructive">{d.cancelled} cancelled</span>
                            ) : null}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                className="flex flex-wrap items-center gap-1 border-b px-4 py-2 print:hidden"
                role="tablist"
              >
                {tabs.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={view === t.key}
                    onClick={() => {
                      setView(t.key);
                      setPage(1);
                    }}
                    className={cn(
                      'rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground',
                      view === t.key && 'bg-muted text-foreground',
                    )}
                  >
                    {t.label} <span className="tabular-nums">({count(t.key)})</span>
                  </button>
                ))}
                {day ? (
                  <button
                    type="button"
                    onClick={() => setDay(null)}
                    className="ml-auto text-xs font-medium text-primary hover:underline"
                  >
                    Show every booking day
                  </button>
                ) : null}
              </div>

              <div className="overflow-x-auto print:overflow-visible">
                <table className="w-full text-xs print:text-[10px]">
                  <thead>
                    <tr className="border-b bg-muted/40 text-xs text-muted-foreground">
                      <th className="py-2 pr-2 pl-5 text-left font-medium">Sr.</th>
                      <th className="px-3 py-2 text-left font-medium">Date</th>
                      <th className="px-3 py-2 text-left font-medium">Booked</th>
                      <th className="px-3 py-2 text-left font-medium">Order</th>
                      <th className="px-3 py-2 text-left font-medium">Customer</th>
                      <th className="px-3 py-2 text-center font-medium">City · booked at</th>
                      <th className="px-3 py-2 text-center font-medium">Items</th>
                      <th className="px-3 py-2 text-center font-medium">Amount</th>
                      <th className="px-3 py-2 text-center font-medium">Received</th>
                      <th className="px-3 py-2 text-center font-medium">Today</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((o, index) => {
                      const pay = PAYMENT[o.paymentStatus] ?? {
                        label: o.paymentStatus,
                        tone: 'neutral' as Tone,
                      };
                      return (
                        <tr
                          key={o.id}
                          onClick={() => setOpened(o)}
                          className={cn(
                            'cursor-pointer border-b align-top transition-colors last:border-b-0 hover:bg-muted/40 print:table-row print:break-inside-avoid',
                            o.status === 'cancelled' && 'text-muted-foreground',
                            !onPage(index) && 'hidden',
                          )}
                          style={o.returned ? undefined : tint(o.date, 5)}
                        >
                          <td
                            className="py-2.5 pr-2 pl-4 text-muted-foreground tabular-nums"
                            style={{
                              borderLeft: `4px solid ${o.returned ? 'var(--muted-foreground)' : dayColor(o.date)}`,
                            }}
                          >
                            {srOf.get(o.id)}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div className="font-medium">{formatDate(o.enteredAt)}</div>
                            <div className="text-xs text-muted-foreground">
                              {formatDate(o.enteredAt, 'h:mm a')}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <BookedChip date={o.date} reportDate={single ? from : ''} />
                            <div className="mt-1">
                              {o.saleType === 'office' ? (
                                <StatusBadge tone="info">Office</StatusBadge>
                              ) : (
                                <StatusBadge tone="neutral">Online</StatusBadge>
                              )}
                            </div>
                            <div
                              className={cn(
                                'mt-1 text-xs text-muted-foreground',
                                o.status === 'pending' &&
                                  o.waitingDays >= 2 &&
                                  'font-semibold text-destructive',
                              )}
                            >
                              {ago(o.waitingDays)}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div className="font-medium">{o.invoiceNo}</div>
                            {o.returned ? (
                              <span className="mt-1 inline-flex items-center gap-1 rounded border border-muted-foreground/40 px-1.5 py-px text-[11px] font-medium tracking-wide uppercase">
                                <Undo2 className="size-3" />
                                Returned
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3 py-2.5">
                            <TruncatedText text={o.customer.name} className="font-medium" maxWidth="10rem" />
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <div>{o.city ?? '—'}</div>
                            <div className="text-xs text-muted-foreground">
                              {o.bookedAt?.name ?? o.bookedAt?.code ?? '—'}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <ul className="min-w-40 space-y-0.5 print:min-w-0">
                              {o.items.map((item, i) => (
                                <li
                                  key={i}
                                  className={cn(product && item.name === product && 'font-semibold')}
                                >
                                  {item.name} <span className="text-muted-foreground">× {item.qty}</span>
                                </li>
                              ))}
                            </ul>
                          </td>
                          <td className="px-3 py-2.5 text-center whitespace-nowrap tabular-nums">
                            <div className="font-medium">{formatAmount(o.total)}</div>
                            <div className="mt-0.5 print:hidden">
                              <StatusBadge tone={pay.tone}>{pay.label}</StatusBadge>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-center whitespace-nowrap tabular-nums">
                            <div className="font-medium">{formatAmount(o.received)}</div>
                            {Number(o.remaining) > 0 ? (
                              <div className="mt-0.5 text-xs text-destructive">
                                {formatAmount(o.remaining)} left
                              </div>
                            ) : null}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <Status order={o} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="print:table-row-group">
                    <tr className="border-t bg-muted/30 font-semibold">
                      <td className="py-2 pr-3 pl-5" colSpan={7}>
                        {counted.length} order{counted.length === 1 ? '' : 's'} ·{' '}
                        {formatCount(pieces(counted))} piece
                        {pieces(counted) === 1 ? '' : 's'}
                        {returnedCount ? (
                          <span className="font-normal text-muted-foreground">
                            {' '}
                            · {returnedCount} returned
                          </span>
                        ) : null}
                        {product
                          ? ` · ${formatCount(rows.reduce((sum, o) => sum + units(o), 0))} × ${product}`
                          : ''}
                      </td>
                      <td className="px-3 py-2 text-center tabular-nums">{formatAmount(total)}</td>
                      <td className="px-3 py-2 text-center tabular-nums">
                        <div>{formatAmount(received)}</div>
                        {remaining > 0 ? (
                          <div className="text-xs font-normal text-destructive">
                            {formatAmount(remaining)} left
                          </div>
                        ) : null}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
              {rows.length ? (
                <div className="flex items-center justify-between gap-2 border-t px-4 py-2 text-xs text-muted-foreground print:hidden">
                  <span>
                    {(pageNow - 1) * pageSize + 1}–{Math.min(pageNow * pageSize, rows.length)} of{' '}
                    {rows.length}
                  </span>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <span>Rows</span>
                      <Select
                        value={String(pageSize)}
                        onValueChange={(v) => {
                          setPageSize(Number(v));
                          setPage(1);
                        }}
                      >
                        <SelectTrigger size="sm" className="w-[4.5rem]" aria-label="Rows per page">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PAGE_SIZES.map((size) => (
                            <SelectItem key={size} value={String(size)}>
                              {size}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <PageNumbers page={pageNow} totalPages={pages} onChange={setPage} />
                  </div>
                </div>
              ) : null}
            </section>
          )}

          <div className="hidden grid-cols-2 gap-16 pt-12 text-sm print:grid">
            <div className="border-t pt-2 text-center">Dispatched by</div>
            <div className="border-t pt-2 text-center">Checked by</div>
          </div>
        </>
      )}
      <OrderSheet order={opened} onClose={() => setOpened(null)} />
    </div>
  );
}

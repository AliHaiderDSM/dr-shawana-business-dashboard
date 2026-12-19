import {
  ArrowRight,
  CalendarDays,
  PackageX,
  Plus,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DateRangePicker } from '@/components/shared/date-range-picker';
import { ErrorState } from '@/components/shared/error-state';
import { PatientId } from '@/components/shared/patient-id';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { appointmentNumber, timeLabel } from '@/features/appointments/constants';
import { useAuth } from '@/lib/auth/auth-context';
import { formatCompactMoney, formatCount, formatDate, formatMoney, isoDate } from '@/lib/format';
import { getRegion } from '@/lib/region';
import { cn } from '@/lib/utils';
import { useAppointmentList, type Appointment } from '@redux/features/appointments';
import {
  MAX_COMPARISONS,
  useComparedRevenue,
  useDailyRevenue,
  useDashboard,
  type DashboardData,
} from '@redux/features/home';
import type { VisitingDoctorFigures } from '@redux/features/visiting-doctors';
import {
  CurrentStay,
  VisitingDoctorChart,
  VisitingDoctorTotals,
} from '@/features/visiting-doctors/visiting-doctor-chart';
import { isCustomPeriod, periodLabel } from './constants';
import { BranchComparison, PendingDeliveries, StockAlerts, TopProducts } from './dashboard-insights';

const SERIES = {
  sales: { label: 'Sales', color: 'var(--chart-1)' },
  appointments: { label: 'Appointments', color: 'var(--chart-2)' },
} as const;

const TOOLTIP_STYLE = {
  background: 'var(--popover)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  color: 'var(--popover-foreground)',
  fontSize: 12,
  boxShadow: 'var(--shadow-md)',
};

const AXIS_TICK = { fontSize: 12, fill: 'var(--muted-foreground)' };

type Tone = 'primary' | 'success' | 'info' | 'warning';

const CHIP_TONES: Record<Tone, string> = {
  primary: 'bg-primary-soft text-primary-soft-foreground',
  success: 'bg-success-soft text-success-soft-foreground',
  info: 'bg-info-soft text-info-soft-foreground',
  warning: 'bg-warning-soft text-warning-soft-foreground',
};

function Trend({ current, previous }: { current: number; previous: number }) {
  if (previous <= 0) return null;
  const change = ((current - previous) / previous) * 100;
  const up = change >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums',
        up
          ? 'bg-success-soft text-success-soft-foreground'
          : 'bg-destructive-soft text-destructive-soft-foreground',
      )}
    >
      <Icon className="size-3" />
      {Math.abs(change).toFixed(1)}%
    </span>
  );
}

function KpiCard({
  label,
  value,
  icon: Icon,
  tone,
  footer,
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone: Tone;
  footer?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium">{label}</span>
        <span
          className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', CHIP_TONES[tone])}
        >
          <Icon className="size-4" />
        </span>
      </div>
      <div className="text-3xl font-semibold tracking-tight tabular-nums">{value}</div>
      {footer ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{footer}</div>
      ) : null}
    </div>
  );
}

function ChartCard({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('flex flex-col rounded-xl border bg-card shadow-xs', className)}>
      <header className="flex items-start justify-between gap-3 border-b px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
        </div>
        {actions}
      </header>
      <div className="flex-1 p-5">{children}</div>
    </section>
  );
}

function previousMonth(month: string) {
  const year = Number(month.slice(0, 4));
  const no = Number(month.slice(5, 7));
  return no === 1 ? `${year - 1}-12` : `${year}-${String(no - 1).padStart(2, '0')}`;
}

function KpiRow({ data }: { data: DashboardData }) {
  const revenueNow = Number(data.sales?.month.revenue ?? 0) + Number(data.appointments?.month.amount ?? 0);
  const custom = isCustomPeriod(data);
  const lastMonth = previousMonth(data.month);
  const dayOfMonth = Number(data.date.slice(8, 10));
  const previous = useDailyRevenue(custom ? null : lastMonth);
  const revenuePrevious = custom
    ? 0
    : sumOf(previous.data?.salesAmount?.slice(0, dayOfMonth)) +
      sumOf(previous.data?.appointmentAmount?.slice(0, dayOfMonth));
  const sameDays = Math.min(dayOfMonth, previous.data?.days.length ?? dayOfMonth);
  const suffix = custom ? 'in period' : 'this month';
  const hasRevenue = Boolean(data.sales || data.appointments);

  const cards: ReactNode[] = [];
  if (data.appointments)
    cards.push(
      <KpiCard
        key="appointments"
        label={`Appointments ${suffix}`}
        value={formatCount(data.appointments.month.count ?? 0)}
        icon={CalendarDays}
        tone="primary"
        footer={`${formatCount(data.appointments.today.count ?? 0)} today`}
      />,
    );
  cards.push(
    <KpiCard
      key="patients"
      label="Patients"
      value={formatCount(data.counts.patients)}
      icon={Users}
      tone="success"
      footer={data.scope === 'branch' ? 'Seen in or added by this branch' : 'Across all branches'}
    />,
  );
  if (hasRevenue)
    cards.push(
      <KpiCard
        key="revenue"
        label={`Revenue ${suffix}`}
        value={formatMoney(revenueNow)}
        icon={Wallet}
        tone="warning"
        footer={
          revenuePrevious > 0 ? (
            <>
              <Trend current={revenueNow} previous={revenuePrevious} />
              vs 1–{sameDays} {monthName(lastMonth, 'MMM')}
            </>
          ) : (
            'Sales and appointment payments'
          )
        }
      />,
    );
  if (data.stock)
    cards.push(
      <KpiCard
        key="low-stock"
        label="Low stock"
        value={formatCount(data.stock.lowStockCount)}
        icon={PackageX}
        tone="info"
        footer="Products at or below their alert level"
      />,
    );
  else if (data.pendingDeliveries !== undefined && !getRegion().directOnlineSales)
    cards.push(
      <KpiCard
        key="deliveries"
        label="Pending deliveries"
        value={formatCount(data.pendingDeliveries)}
        icon={Truck}
        tone="info"
        footer="Sales waiting to be delivered"
      />,
    );

  return (
    <div
      className={cn(
        'grid gap-px overflow-hidden rounded-xl border bg-border shadow-xs sm:grid-cols-2',
        cards.length >= 4 ? 'xl:grid-cols-4' : cards.length === 3 ? 'xl:grid-cols-3' : '',
      )}
    >
      {cards}
    </div>
  );
}

type SeriesKey = keyof typeof SERIES;
type RevenuePoint = { label: string; dates: (string | undefined)[]; values: Partial<Record<string, number>> };
type DailyQuery = ReturnType<typeof useDailyRevenue>;

const MONTH_NUMBERS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const MONTH_COLORS = [
  'var(--chart-1)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
  'var(--chart-2)',
];
const monthName = (month: string, pattern = 'MMMM yyyy') => formatDate(`${month}-01`, pattern);
const sumOf = (values: string[] | undefined) => (values ?? []).reduce((sum, v) => sum + Number(v), 0);
const monthColor = (index: number) => MONTH_COLORS[index % MONTH_COLORS.length] ?? 'var(--chart-1)';
const lineId = (key: SeriesKey, index: number) => `${key}-${index}`;
const seriesOf = (query: DailyQuery, key: SeriesKey) =>
  key === 'sales' ? query.data?.salesAmount : query.data?.appointmentAmount;

function compareOptions(year: number, exclude: string[]) {
  const current = isoDate().slice(0, 7);
  return [year, year - 1]
    .flatMap((y) => [...MONTH_NUMBERS].reverse().map((m) => `${y}-${m}`))
    .filter((m) => !exclude.includes(m) && m <= current);
}

function SeriesToggle({
  series,
  checked,
  byStyle,
  onChange,
}: {
  series: SeriesKey;
  checked: boolean;
  byStyle: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium select-none">
      <Checkbox checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      {byStyle ? (
        <span
          className={cn(
            'w-5 border-t-2 border-foreground',
            series === 'appointments' ? 'border-dashed' : 'border-solid',
          )}
        />
      ) : (
        <span className="size-2.5 rounded-full" style={{ background: SERIES[series].color }} />
      )}
      {SERIES[series].label}
    </label>
  );
}

function MonthChip({ month, color, onRemove }: { month: string; color: string; onRemove?: () => void }) {
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-full border bg-card pr-1 pl-2.5 text-xs font-medium">
      <span className="size-2.5 rounded-full" style={{ background: color }} />
      {monthName(month, 'MMM yyyy')}
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${monthName(month)}`}
          className="flex size-5 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-3" />
        </button>
      ) : (
        <span className="w-1.5" />
      )}
    </span>
  );
}

function ComparisonSummary({
  months,
  series,
  total,
  days,
}: {
  months: string[];
  series: SeriesKey[];
  total: (key: SeriesKey, index: number) => number;
  days: number;
}) {
  const span = (month: string) => `1–${days} ${monthName(month, 'MMM yyyy')}`;
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {series.map((key) => {
        const now = total(key, 0);
        return (
          <div key={key} className="rounded-lg border bg-muted/30 px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <span className="size-2.5 rounded-full" style={{ background: monthColor(0) }} />
              {SERIES[key].label} · {span(months[0] ?? '')}
            </div>
            <div className="mt-2 text-lg font-semibold tabular-nums">{formatMoney(now)}</div>
            <ul className="mt-2 space-y-1.5 border-t pt-2">
              {months.slice(1).map((month, i) => {
                const before = total(key, i + 1);
                return (
                  <li key={month} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <span className="size-2 rounded-full" style={{ background: monthColor(i + 1) }} />
                      {span(month)}
                    </span>
                    <span className="flex items-center gap-2 tabular-nums">
                      {formatMoney(before)}
                      <Trend current={now} previous={before} />
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function RevenueChart({
  data,
  year,
  years,
  onYearChange,
}: {
  data: DashboardData;
  year: number;
  years: number[];
  onYearChange: (year: number) => void;
}) {
  const [monthNo, setMonthNo] = useState('all');
  const [compares, setCompares] = useState<string[]>([]);
  const [visible, setVisible] = useState<Record<SeriesKey, boolean>>({ sales: true, appointments: true });

  const primary = monthNo === 'all' ? null : `${year}-${monthNo}`;
  const comparing = primary ? compares.filter((m) => m !== primary) : [];
  const daily = useDailyRevenue(primary);
  const others = useComparedRevenue(comparing);
  const queries = primary ? [daily, ...others] : [];
  const months = primary ? [primary, ...comparing] : [];
  const multi = months.length > 1;
  const addable = primary && comparing.length < MAX_COMPARISONS ? compareOptions(year, months) : [];

  const allowed = (['sales', 'appointments'] as const).filter((key) =>
    key === 'sales' ? data.charts.salesAmount : data.charts.appointmentAmount,
  );
  const shown = allowed.filter((key) => visible[key]);
  const field = (key: SeriesKey) => (key === 'sales' ? 'salesAmount' : 'appointmentAmount');

  const todayIso = isoDate();
  const thisMonth = todayIso.slice(0, 7);
  const elapsed = (days: string[] | undefined) => (days ?? []).filter((d) => d <= todayIso).length;
  const sharedDays = Math.min(...queries.map((q) => elapsed(q.data?.days)));
  let points: RevenuePoint[];
  if (primary) {
    const length = Math.max(0, ...queries.map((q) => q.data?.days.length ?? 0));
    const totals: Record<string, number> = {};
    points = Array.from({ length }, (_, i) => {
      const dates = queries.map((q) => q.data?.days[i]);
      const point: RevenuePoint = { label: String(i + 1), dates, values: {} };
      queries.forEach((query, m) => {
        const date = dates[m];
        if (!date || date > todayIso) return;
        for (const key of allowed) {
          const id = lineId(key, m);
          totals[id] = (totals[id] ?? 0) + Number(seriesOf(query, key)?.[i] ?? 0);
          point.values[id] = totals[id];
        }
      });
      return point;
    });
  } else {
    points = data.charts.months.map((month, i) => {
      const point: RevenuePoint = { label: formatDate(`${month}-01`, 'MMM'), dates: [], values: {} };
      if (month <= thisMonth)
        for (const key of allowed) point.values[lineId(key, 0)] = Number(data.charts[field(key)]?.[i] ?? 0);
      return point;
    });
  }

  const lines = (primary ? months : [String(year)]).flatMap((month, m) =>
    shown.map((key) => ({
      id: lineId(key, m),
      key,
      month,
      color: multi ? monthColor(m) : SERIES[key].color,
    })),
  );
  const failed = queries.find((q) => q.error)?.error;
  const loading = queries.some((q) => q.isFetching);
  const empty = !loading && points.every((p) => lines.every((line) => !p.values[line.id]));
  const periodText = primary ? monthName(primary) : String(year);
  const dot = (color: string, r: number) => ({ r, fill: color, stroke: 'var(--card)', strokeWidth: 2 });

  return (
    <ChartCard
      title={primary ? 'Running revenue' : 'Monthly revenue'}
      description={
        primary
          ? `Total received from the 1st up to each day · ${monthName(primary)}${multi ? ` compared with ${comparing.map((m) => monthName(m, 'MMM yyyy')).join(', ')}` : ''}`
          : 'Payments received per month'
      }
      className="xl:col-span-2"
      actions={
        <div className="flex flex-wrap justify-end gap-2">
          <Select value={String(year)} onValueChange={(v) => onYearChange(Number(v))}>
            <SelectTrigger size="sm" className="w-24" aria-label="Year">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {years.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={monthNo}
            onValueChange={(v) => {
              setMonthNo(v);
              if (v === 'all') setCompares([]);
            }}
          >
            <SelectTrigger size="sm" className="w-32" aria-label="Month">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All months</SelectItem>
              {MONTH_NUMBERS.map((m) => (
                <SelectItem key={m} value={m}>
                  {formatDate(`${year}-${m}-01`, 'MMMM')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      }
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          {allowed.map((key) => (
            <SeriesToggle
              key={key}
              series={key}
              checked={visible[key]}
              byStyle={multi}
              onChange={(checked) => setVisible((v) => ({ ...v, [key]: checked }))}
            />
          ))}
        </div>
        {primary ? (
          <div className="flex flex-wrap items-center gap-2">
            {multi
              ? months.map((month, m) => (
                  <MonthChip
                    key={month}
                    month={month}
                    color={monthColor(m)}
                    onRemove={m === 0 ? undefined : () => setCompares((c) => c.filter((x) => x !== month))}
                  />
                ))
              : null}
            {addable.length ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-7 gap-1 px-2.5 text-xs">
                    <Plus className="size-3.5" />
                    Compare
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="max-h-72 overflow-y-auto">
                  {addable.map((m) => (
                    <DropdownMenuItem
                      key={m}
                      onSelect={() => setCompares((c) => [...c.filter((x) => x !== primary), m])}
                    >
                      {monthName(m, 'MMM yyyy')}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="relative h-72">
        {failed ? (
          <ErrorState error={failed} onRetry={() => queries.forEach((q) => void q.refetch())} />
        ) : loading ? (
          <Skeleton className="absolute inset-0 rounded-lg" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
              <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                interval={primary ? 'preserveStartEnd' : 0}
                minTickGap={primary ? 8 : 0}
              />
              <YAxis
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                width={76}
                tickFormatter={(v: number) => formatCompactMoney(v)}
                domain={[0, (max: number) => Math.max(max, 1000)]}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                cursor={{ stroke: 'var(--border-strong)', strokeWidth: 1 }}
                labelFormatter={(label, payload) => {
                  const point = payload?.[0]?.payload as RevenuePoint | undefined;
                  if (!primary || !point) return String(label);
                  return point.dates.map((d) => (d ? formatDate(d, 'dd MMM yyyy') : '—')).join(' vs ');
                }}
                formatter={(value, name) => [formatMoney(Number(value)), String(name)]}
              />
              {lines.map((line) => (
                <Line
                  key={line.id}
                  type="monotone"
                  dataKey={(p: RevenuePoint) => p.values[line.id]}
                  name={
                    multi
                      ? `${SERIES[line.key].label} · ${monthName(line.month, 'MMM yyyy')}`
                      : SERIES[line.key].label
                  }
                  stroke={line.color}
                  strokeWidth={2}
                  strokeDasharray={multi && line.key === 'appointments' ? '5 4' : undefined}
                  dot={primary ? false : dot(line.color, 4)}
                  activeDot={dot(line.color, primary ? 4 : 5)}
                  connectNulls={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
        {failed ? null : !loading && shown.length === 0 ? (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
            Tick Sales or Appointments to show the chart.
          </p>
        ) : !loading && empty ? (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
            No payments recorded in {periodText}.
          </p>
        ) : null}
      </div>
      {multi && !loading && !failed && shown.length ? (
        <ComparisonSummary
          months={months}
          series={shown}
          days={sharedDays}
          total={(key, m) => {
            const query = queries[m];
            return query ? sumOf(seriesOf(query, key)?.slice(0, sharedDays)) : 0;
          }}
        />
      ) : null}
    </ChartCard>
  );
}

function RevenueSplit({ data }: { data: DashboardData }) {
  const slices = [
    {
      key: 'sales',
      ...SERIES.sales,
      value: Number(data.revenueSplit?.sales ?? data.sales?.month.revenue ?? 0),
    },
    {
      key: 'appointments',
      ...SERIES.appointments,
      value: Number(data.revenueSplit?.consultations ?? data.appointments?.month.amount ?? 0),
    },
  ].filter((s) => (s.key === 'sales' ? data.sales : data.appointments));
  const total = slices.reduce((sum, s) => sum + s.value, 0);

  return (
    <ChartCard
      title="Revenue split"
      description={
        isCustomPeriod(data)
          ? periodLabel(data)
          : `This month · ${formatDate(`${data.month}-01`, 'MMMM yyyy')}`
      }
    >
      <div className="relative h-56">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={
                total > 0 ? slices : [{ key: 'empty', label: 'No revenue', value: 1, color: 'var(--muted)' }]
              }
              dataKey="value"
              nameKey="label"
              innerRadius="62%"
              outerRadius="92%"
              paddingAngle={total > 0 && slices.length > 1 ? 2 : 0}
              stroke="var(--card)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {(total > 0 ? slices : [{ key: 'empty', color: 'var(--muted)' }]).map((s) => (
                <Cell key={s.key} fill={s.color} />
              ))}
            </Pie>
            {total > 0 ? (
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value, name) => [formatMoney(Number(value)), String(name)]}
              />
            ) : null}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-muted-foreground">Total</span>
          <span className="text-lg font-semibold tabular-nums">{formatCompactMoney(total)}</span>
        </div>
      </div>
      <ul className="mt-4 space-y-2">
        {slices.map((s) => (
          <li key={s.key} className="flex items-center gap-2 text-sm">
            <span className="size-2.5 rounded-full" style={{ background: s.color }} />
            <span className="text-muted-foreground">{s.label}</span>
            <span className="ml-auto font-medium tabular-nums">{formatMoney(s.value)}</span>
            <span className="w-12 text-right text-xs text-muted-foreground tabular-nums">
              {total > 0 ? `${Math.round((s.value / total) * 100)}%` : '—'}
            </span>
          </li>
        ))}
      </ul>
    </ChartCard>
  );
}

type DoctorGroups = NonNullable<DashboardData['doctorsByBranch']>;
type BranchPoint = { branch: string; name: string; sales: number; appointments: number };

function BranchTooltip({
  active,
  label,
  points,
}: {
  active?: boolean;
  label?: string | number;
  points: BranchPoint[];
}) {
  if (!active) return null;
  const point = points.find((p) => p.branch === label);
  if (!point) return null;
  return (
    <div style={TOOLTIP_STYLE} className="min-w-52 space-y-1 px-3 py-2">
      <div className="font-semibold">{point.name}</div>
      <div className="flex justify-between gap-6">
        <span className="flex items-center gap-2 text-muted-foreground">
          <span className="size-2.5 rounded-full" style={{ background: SERIES.sales.color }} />
          Office sales
        </span>
        <span className="tabular-nums">{formatMoney(point.sales)}</span>
      </div>
      <div className="flex justify-between gap-6">
        <span className="flex items-center gap-2 text-muted-foreground">
          <span className="size-2.5 rounded-full" style={{ background: SERIES.appointments.color }} />
          Appointments
        </span>
        <span className="tabular-nums">{formatMoney(point.appointments)}</span>
      </div>
    </div>
  );
}

function BranchRevenue({ rows, label }: { rows: NonNullable<DashboardData['byBranch']>; label: string }) {
  const points: BranchPoint[] = rows.map((r) => ({
    branch: r.branch,
    name: r.name,
    sales: Number(r.officeSalesMonth),
    appointments: Number(r.appointmentsMonth),
  }));
  return (
    <ChartCard
      title="Revenue by branch"
      description={`${label}, office sales and appointment payments`}
      className="xl:col-span-2"
    >
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={points}
            margin={{ top: 8, right: 12, bottom: 0, left: 4 }}
            barCategoryGap="28%"
            barGap={4}
          >
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="branch" tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <YAxis
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={64}
              tickFormatter={(v: number) => formatCompactMoney(v)}
              domain={[0, (max: number) => Math.max(max, 1000)]}
            />
            <Tooltip
              cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
              content={<BranchTooltip points={points} />}
            />
            <Legend
              verticalAlign="top"
              align="right"
              iconType="circle"
              wrapperStyle={{ fontSize: 12, paddingBottom: 12 }}
            />
            <Bar
              dataKey="sales"
              name="Office sales"
              fill={SERIES.sales.color}
              radius={[4, 4, 0, 0]}
              maxBarSize={40}
            />
            <Bar
              dataKey="appointments"
              name={SERIES.appointments.label}
              fill={SERIES.appointments.color}
              radius={[4, 4, 0, 0]}
              maxBarSize={40}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

function OnlineSalesCard({
  online,
  label,
}: {
  online: NonNullable<DashboardData['onlineSales']>;
  label: string;
}) {
  const points = [{ branch: online.code, name: online.name, online: Number(online.amount) }];
  return (
    <ChartCard title="Online sales" description={`${label}, booked and shipped by ${online.name}`}>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 4 }} barCategoryGap="40%">
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="branch" tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <YAxis
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={64}
              tickFormatter={(v: number) => formatCompactMoney(v)}
              domain={[0, (max: number) => Math.max(max, 1000)]}
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
              labelFormatter={() => online.name}
              formatter={(value) => [formatMoney(Number(value)), 'Online sales']}
            />
            <Bar
              dataKey="online"
              name="Online sales"
              fill="var(--chart-3)"
              radius={[4, 4, 0, 0]}
              maxBarSize={72}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

function OnlineSalesByBranch({
  rows,
  label,
}: {
  rows: NonNullable<DashboardData['byBranch']>;
  label: string;
}) {
  const points = rows.map((r) => ({ branch: r.branch, name: r.name, online: Number(r.onlineSalesMonth) }));
  const total = points.reduce((sum, p) => sum + p.online, 0);
  return (
    <ChartCard
      title="Online sales by branch"
      description={`${label}, orders booked by each branch · ${formatMoney(total)} in all`}
    >
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 4 }} barCategoryGap="28%">
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="branch" tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <YAxis
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={64}
              tickFormatter={(v: number) => formatCompactMoney(v)}
              domain={[0, (max: number) => Math.max(max, 1000)]}
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
              labelFormatter={(code) => points.find((p) => p.branch === code)?.name ?? String(code)}
              formatter={(value) => [formatMoney(Number(value)), 'Online sales']}
            />
            <Bar
              dataKey="online"
              name="Online sales"
              fill="var(--chart-3)"
              radius={[4, 4, 0, 0]}
              maxBarSize={40}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

type DoctorPoint = DoctorGroups[number]['doctors'][number];

function DoctorTooltip({ active, payload }: { active?: boolean; payload?: { payload: DoctorPoint }[] }) {
  const d = active ? payload?.[0]?.payload : undefined;
  if (!d) return null;
  return (
    <div style={TOOLTIP_STYLE} className="space-y-1 px-3 py-2">
      <div className="font-semibold">{d.doctor}</div>
      <div className="flex justify-between gap-6">
        <span className="text-muted-foreground">Sales revenue</span>
        <span className="tabular-nums">{formatMoney(d.patientSales)}</span>
      </div>
      <div className="flex justify-between gap-6">
        <span className="text-muted-foreground">Appointments</span>
        <span className="tabular-nums">{formatCount(d.appointments)}</span>
      </div>
      <div className="flex justify-between gap-6 border-t pt-1">
        <span className="text-muted-foreground">Commission ({Number(d.commissionPercent)}%)</span>
        <span className="font-semibold tabular-nums">{formatMoney(d.commission)}</span>
      </div>
      <div className="text-muted-foreground">on their patients’ sales, online and office</div>
    </div>
  );
}

const SECTION_LABEL = 'text-[11px] font-semibold uppercase tracking-wide text-muted-foreground';

function BranchRecordsChart({ sales, appointmentPay }: { sales: number; appointmentPay: number }) {
  const points = [
    { label: 'Office sales', value: sales, fill: SERIES.sales.color },
    { label: 'Appt pay', value: appointmentPay, fill: SERIES.appointments.color },
  ];
  return (
    <div className="h-20">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={points}
          layout="vertical"
          margin={{ top: 4, right: 68, bottom: 4, left: 4 }}
          barCategoryGap="30%"
        >
          <XAxis type="number" hide domain={[0, (max: number) => Math.max(max, 1000)]} />
          <YAxis
            type="category"
            dataKey="label"
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={82}
          />
          <Tooltip
            cursor={{ fill: 'var(--muted)', opacity: 0.4 }}
            contentStyle={TOOLTIP_STYLE}
            formatter={(value) => [formatMoney(Number(value)), 'Amount']}
          />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={18}>
            {points.map((p) => (
              <Cell key={p.label} fill={p.fill} />
            ))}
            <LabelList
              dataKey="value"
              position="right"
              offset={8}
              fontSize={11}
              className="fill-foreground font-medium"
              formatter={(value) => formatCompactMoney(Number(value))}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function DoctorRevenue({
  groups,
  byBranch,
  visiting,
}: {
  groups: DoctorGroups;
  visiting: VisitingDoctorFigures[];
  byBranch?: NonNullable<DashboardData['byBranch']>;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {groups.map((g) => {
        const active = g.doctors.filter((d) => Number(d.revenue) > 0);
        const points = active.map((d) => ({ ...d, amount: Number(d.revenue) }));
        const branch = byBranch?.find((b) => b.branch === g.branch);
        const appointmentsCount =
          branch?.appointments ?? g.doctors.reduce((sum, d) => sum + d.appointments, 0);
        const shares = visiting.flatMap((v) =>
          v.branches
            .filter((b) => b.branch === g.branch && b.active)
            .map((share) => ({ ...share, doctorId: v.doctorId, doctor: v.doctor })),
        );
        const patientSales = g.doctors.reduce((sum, d) => sum + Number(d.patientSales), 0);
        return (
          <ChartCard
            key={g.branch}
            title={g.name}
            description={`${formatMoney(points.reduce((sum, p) => sum + p.amount, 0))} from ${points.length} active ${points.length === 1 ? 'doctor' : 'doctors'}`}
          >
            <div className="space-y-2">
              <div className={SECTION_LABEL}>Branch records</div>
              <BranchRecordsChart
                sales={branch ? Number(branch.officeSalesMonth) : patientSales}
                appointmentPay={branch ? Number(branch.appointmentsMonth) : 0}
              />
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                <span>
                  <span className="font-semibold text-foreground">{formatCount(appointmentsCount)}</span>{' '}
                  appointments
                </span>
                <span>
                  <span className="font-semibold text-foreground">{formatCount(points.length)}</span> active{' '}
                  {points.length === 1 ? 'doctor' : 'doctors'}
                </span>
              </div>
              {shares.map((share) => (
                <Link
                  key={share.doctorId}
                  to={`/visiting-doctors/${share.doctorId}`}
                  className="block rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground tabular-nums transition-colors hover:bg-accent"
                >
                  <span className="font-semibold text-foreground">{share.doctor}</span>’s part of this branch:{' '}
                  <span className="font-semibold text-foreground">{formatMoney(share.officeSales)}</span>{' '}
                  office sales,{' '}
                  <span className="font-semibold text-foreground">
                    {formatMoney(share.appointmentPayments)}
                  </span>{' '}
                  appointment pay, {formatCount(share.appointments)}{' '}
                  {share.appointments === 1 ? 'appointment' : 'appointments'}
                  {Number(share.estimatedSales) > 0 ? ' (sales partly estimated)' : ''}
                </Link>
              ))}
            </div>
            {points.length ? (
              <div className="mt-4 space-y-2 border-t pt-4">
                <div className={SECTION_LABEL}>By doctor · appointment pay</div>
                <div style={{ height: Math.max(96, points.length * 44 + 16) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={points}
                      layout="vertical"
                      margin={{ top: 0, right: 16, bottom: 0, left: 4 }}
                      barCategoryGap="24%"
                    >
                      <CartesianGrid stroke="var(--chart-grid)" horizontal={false} />
                      <XAxis
                        type="number"
                        tick={AXIS_TICK}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v: number) => formatCompactMoney(v)}
                        domain={[0, (max: number) => Math.max(max, 1000)]}
                      />
                      <YAxis
                        type="category"
                        dataKey="doctor"
                        tick={AXIS_TICK}
                        tickLine={false}
                        axisLine={false}
                        width={130}
                      />
                      <Tooltip content={<DoctorTooltip />} cursor={{ fill: 'var(--muted)', opacity: 0.5 }} />
                      <Bar
                        dataKey="amount"
                        fill={SERIES.appointments.color}
                        radius={[0, 4, 4, 0]}
                        maxBarSize={28}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : null}
          </ChartCard>
        );
      })}
    </div>
  );
}

const TODAY_BADGE_BASE = 'rounded-full border px-2 py-0.5 text-[11px] leading-none font-medium';
const TODAY_BADGE_INFO = 'border-info/30 bg-info-soft text-info-soft-foreground';
const TODAY_BADGE_MUTED = 'border-border bg-muted text-muted-foreground';
const TODAY_BADGE_WARNING = 'border-warning/30 bg-warning-soft text-warning-soft-foreground';
const TODAY_BADGE_SUCCESS = 'border-success/30 bg-success-soft text-success-soft-foreground';

function TodayAppointments() {
  const today = isoDate();
  const list = useAppointmentList({ from: today, to: today, sort: 'date', pageSize: 50 });
  const rows: Appointment[] = list.data?.data ?? [];
  const waiting = rows.filter((a) => a.status === 'booked').length;
  return (
    <ChartCard
      title="Today's appointments"
      description={
        list.isLoading
          ? formatDate(today, 'EEEE, dd MMM')
          : `${formatDate(today, 'EEEE, dd MMM')} · ${rows.length} booked, ${waiting} still waiting`
      }
      className="xl:col-span-2"
      actions={
        <Button asChild variant="outline" size="sm">
          <Link to={`/appointments?view=list&from=${today}&to=${today}`}>Open</Link>
        </Button>
      }
    >
      {list.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <div className="flex h-full min-h-48 items-center justify-center text-sm text-muted-foreground">
          No appointments today
        </div>
      ) : (
        <ul className="max-h-80 divide-y overflow-y-auto">
          {rows.map((a, i) => (
            <li key={a.id}>
              <Link
                to={`/appointments/${a.id}`}
                className="flex items-center gap-3 rounded-md px-2 py-2.5 hover:bg-muted/50"
              >
                <span className="w-5 shrink-0 text-center text-xs font-medium text-muted-foreground tabular-nums">
                  {i + 1}
                </span>
                <span className="w-16 shrink-0 tabular-nums">
                  <span className="block text-sm font-semibold">{timeLabel(a.timeFrom)}</span>
                  <span className="block text-xs text-muted-foreground">{timeLabel(a.timeTo)}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium">{a.patient?.name}</span>
                    <PatientId no={a.patient?.patientNo} className="text-xs" />
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-muted-foreground tabular-nums">
                      APP#{appointmentNumber(a)}
                    </span>
                    <span
                      className={cn(
                        TODAY_BADGE_BASE,
                        a.mode === 'online' ? TODAY_BADGE_INFO : TODAY_BADGE_MUTED,
                      )}
                    >
                      {a.mode === 'online' ? 'Online' : 'Physical'}
                    </span>
                    <span
                      className={cn(
                        TODAY_BADGE_BASE,
                        a.repeatNo
                          ? TODAY_BADGE_INFO
                          : a.visitType === 'followup'
                            ? TODAY_BADGE_WARNING
                            : TODAY_BADGE_SUCCESS,
                      )}
                    >
                      {a.repeatNo ? 'Repeat visit' : a.visitType === 'followup' ? 'Follow up' : 'New'}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 text-right text-sm font-medium tabular-nums">
                  {formatMoney(a.receivedAmount)}
                </span>
                <StatusBadge status={a.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

function VisitingDoctorCard({
  figures,
  label,
  period,
}: {
  figures: VisitingDoctorFigures;
  label: string;
  period: { from?: string; to?: string };
}) {
  const search = new URLSearchParams(
    Object.entries(period).filter((entry): entry is [string, string] => Boolean(entry[1])),
  ).toString();
  return (
    <ChartCard
      title={figures.doctor}
      description={`${label}, work in every branch. Already included in each branch’s totals.`}
      actions={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <CurrentStay visit={figures.currentVisit} />
          <Button asChild variant="outline" size="sm">
            <Link to={`/visiting-doctors/${figures.doctorId}${search ? `?${search}` : ''}`}>
              All records
              <ArrowRight />
            </Link>
          </Button>
        </div>
      }
    >
      <div className="grid gap-6 xl:grid-cols-2">
        <VisitingDoctorTotals totals={figures.totals} />
        <VisitingDoctorChart branches={figures.branches} />
      </div>
    </ChartCard>
  );
}

export function DashboardOverview() {
  const { me } = useAuth();
  const isDoctor = me?.role === 'doctor';
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [params, setParams] = useSearchParams();
  const period = { from: params.get('from') ?? undefined, to: params.get('to') ?? undefined };
  const dashboard = useDashboard(year, period);
  const setPeriod = ({ from, to }: { from?: string; to?: string }) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries({ from, to: to ?? from })) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  const years = Array.from({ length: 5 }, (_, i) => thisYear - i);

  if (dashboard.isLoading)
    return (
      <div className="space-y-6">
        <Skeleton className="h-36 w-full rounded-xl" />
        <div className="grid gap-6 xl:grid-cols-3">
          <Skeleton className="h-96 rounded-xl xl:col-span-2" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </div>
    );
  if (dashboard.error || !dashboard.data)
    return <ErrorState error={dashboard.error} onRetry={() => void dashboard.refetch()} />;

  const data = dashboard.data;
  const hasCharts = Boolean(data.charts.salesAmount || data.charts.appointmentAmount);
  const insights = [
    data.charts.productSales ? <TopProducts key="top" /> : null,
    data.scope === 'branch' && data.stock ? <StockAlerts key="stock" data={data} /> : null,
    data.pendingDeliveries !== undefined && !getRegion().directOnlineSales ? (
      <PendingDeliveries key="pending" count={data.pendingDeliveries} />
    ) : null,
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground">
        <DateRangePicker
          from={period.from}
          to={period.to}
          onChange={setPeriod}
          placeholder="This month"
          className="mr-auto sm:mr-2"
        />
        <span>
          {data.scope === 'all_branches' ? 'All branches' : 'This branch'} · updated at{' '}
          {formatDate(new Date(dashboard.fulfilledTimeStamp ?? 0), 'h:mm a')}
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="size-7"
          aria-label="Refresh dashboard"
          disabled={dashboard.isFetching}
          onClick={() => void dashboard.refetch()}
        >
          <RefreshCw className={cn(dashboard.isFetching && 'animate-spin')} />
        </Button>
      </div>
      <KpiRow data={data} />
      {isDoctor ? (
        <>
          <div className="grid gap-6 xl:grid-cols-3">
            <TodayAppointments />
            {hasCharts ? <RevenueSplit data={data} /> : null}
          </div>
          {hasCharts ? <RevenueChart data={data} year={year} years={years} onYearChange={setYear} /> : null}
        </>
      ) : hasCharts ? (
        <div className="grid gap-6 xl:grid-cols-3">
          <RevenueChart data={data} year={year} years={years} onYearChange={setYear} />
          <RevenueSplit data={data} />
        </div>
      ) : null}
      {insights.length ? (
        <div className={cn('grid gap-6 lg:grid-cols-2', insights.length > 2 && 'xl:grid-cols-3')}>
          {insights}
        </div>
      ) : null}
      {hasCharts && data.byBranch?.length ? (
        <section className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-3">
            <BranchRevenue rows={data.byBranch} label={periodLabel(data)} />
            {data.onlineSales ? (
              <OnlineSalesCard online={data.onlineSales} label={periodLabel(data)} />
            ) : (
              <OnlineSalesByBranch rows={data.byBranch} label={periodLabel(data)} />
            )}
            <BranchComparison rows={data.byBranch} label={periodLabel(data)} />
          </div>
          {(data.visitingDoctors ?? []).map((figures) => (
            <VisitingDoctorCard
              key={figures.doctorId}
              figures={figures}
              label={periodLabel(data)}
              period={period}
            />
          ))}
          {data.doctorsByBranch?.length ? (
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold">By doctor</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {periodLabel(data)}, each branch's sales and appointments, with appointment payments per
                  doctor. Hover a bar for the commission on sales to their patients.
                </p>
              </div>
              <DoctorRevenue
                groups={data.doctorsByBranch}
                byBranch={data.byBranch}
                visiting={data.visitingDoctors ?? []}
              />
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

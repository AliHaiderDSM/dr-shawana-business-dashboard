import { CalendarDays, MapPin, Receipt, Wallet, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCompactMoney, formatCount, formatDate, formatMoney } from '@/lib/format';
import type { DoctorVisit, VisitingDoctorFigures } from '@redux/features/visiting-doctors';

type BranchFigures = VisitingDoctorFigures['branches'][number];
type Point = BranchFigures & { salesAmount: number; appointmentAmount: number };

const AXIS_TICK = { fontSize: 12, fill: 'var(--muted-foreground)' };
const BARS = [
  { key: 'salesAmount', label: 'Sales', color: 'var(--revenue-office)' },
  { key: 'appointmentAmount', label: 'Appointment payments', color: 'var(--revenue-appointments)' },
] as const;

export const stayDates = (visit: Pick<DoctorVisit, 'from' | 'to'>) =>
  `${formatDate(visit.from)} – ${visit.to ? formatDate(visit.to) : 'until further notice'}`;

export function CurrentStay({ visit }: { visit: DoctorVisit | null }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted/50 px-2.5 py-1 text-xs font-medium">
      <MapPin className="size-3.5 text-primary" />
      {visit ? `Now in ${visit.branchName}` : 'No stay scheduled today'}
    </span>
  );
}

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  const point = active ? payload?.[0]?.payload : undefined;
  if (!point) return null;
  const rows: [string, string][] = [
    ['Office sales', formatMoney(point.officeSales)],
    ['Online sales', formatMoney(point.onlineSales)],
    ['Appointment payments', formatMoney(point.appointmentPayments)],
    ['Appointments', formatCount(point.appointments)],
    ...(Number(point.estimatedSales) > 0
      ? ([['Estimated part of sales', formatMoney(point.estimatedSales)]] as [string, string][])
      : []),
  ];
  return (
    <div className="min-w-56 space-y-1 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <div className="font-semibold">{point.branchName}</div>
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-6">
          <span className="text-muted-foreground">{label}</span>
          <span className="tabular-nums">{value}</span>
        </div>
      ))}
    </div>
  );
}

export function VisitingDoctorChart({ branches }: { branches: BranchFigures[] }) {
  const points: Point[] = branches.map((b) => ({
    ...b,
    salesAmount: Number(b.sales),
    appointmentAmount: Number(b.appointmentPayments),
  }));
  return (
    <div style={{ height: Math.max(150, points.length * 60 + 56) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={points}
          layout="vertical"
          margin={{ top: 0, right: 72, bottom: 0, left: 4 }}
          barCategoryGap="26%"
          barGap={2}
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
            dataKey="branchName"
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={110}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--muted)', opacity: 0.5 }} />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="circle"
            wrapperStyle={{ fontSize: 12, paddingBottom: 12 }}
          />
          {BARS.map((bar) => (
            <Bar
              key={bar.key}
              dataKey={bar.key}
              name={bar.label}
              fill={bar.color}
              radius={[0, 4, 4, 0]}
              maxBarSize={18}
            >
              <LabelList
                dataKey={bar.key}
                position="right"
                offset={8}
                fontSize={11}
                className="fill-foreground font-medium"
                formatter={(value) => (Number(value) ? formatCompactMoney(Number(value)) : '')}
              />
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function Figure({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  hint: string;
}) {
  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="size-4" />
        {label}
      </div>
      <div className="mt-1.5 text-xl font-semibold tabular-nums">{value}</div>
      <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">{hint}</div>
    </div>
  );
}

export function VisitingDoctorTotals({ totals }: { totals: VisitingDoctorFigures['totals'] }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <Figure
          icon={Receipt}
          label="Total sales"
          value={formatMoney(totals.sales)}
          hint={`Office ${formatMoney(totals.officeSales)} · Online ${formatMoney(totals.onlineSales)}`}
        />
        <Figure
          icon={Wallet}
          label="Appointment payments"
          value={formatMoney(totals.appointmentPayments)}
          hint="Received in the period"
        />
        <Figure
          icon={CalendarDays}
          label="Appointments"
          value={formatCount(totals.appointments)}
          hint={`${formatCount(totals.salesCount)} sales made`}
        />
      </div>
      {Number(totals.estimatedSales) > 0 ? (
        <p className="text-xs text-muted-foreground">
          {formatMoney(totals.estimatedSales)} of the sales is an estimate: no doctor was saved on those
          sales, so they are counted because the patient had an appointment with this doctor.
        </p>
      ) : null}
    </div>
  );
}

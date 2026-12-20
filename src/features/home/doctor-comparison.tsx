import { useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ErrorState } from '@/components/shared/error-state';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCompactMoney, formatCount, formatDate, formatMoney } from '@/lib/format';
import { useDashboard, type DashboardData, type DashboardPeriod } from '@redux/features/home';
import { isCustomPeriod, monthPeriod, periodLabel } from './constants';
import { MonthFilter } from './month-filter';

type DoctorTotals = NonNullable<DashboardData['doctorComparison']>[number];
type Measure = 'appointments' | 'sales';

interface Slice {
  id: string;
  name: string;
  value: number;
  color: string;
  facts: [label: string, value: string][];
}

const MEASURES: Record<Measure, string> = { appointments: 'Appointments', sales: 'Sales' };
const COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
];
const REST_COLOR = 'var(--muted-foreground)';

const salesOf = (d: DoctorTotals) => Number(d.officeSales) + Number(d.onlineSales);
const valueOf = (d: DoctorTotals, measure: Measure) =>
  measure === 'sales' ? salesOf(d) : Number(d.appointmentPay);
const shareOf = (value: number, total: number) => `${((value / total) * 100).toFixed(1)}%`;

function factsOf(doctor: DoctorTotals, measure: Measure): Slice['facts'] {
  return measure === 'sales'
    ? [
        ['Office sales', formatMoney(doctor.officeSales)],
        ['Online sales', formatMoney(doctor.onlineSales)],
      ]
    : [['Appointments', formatCount(doctor.appointments)]];
}

function colorsByDoctor(doctors: DoctorTotals[]) {
  const ranked = [...doctors].sort(
    (a, b) => salesOf(b) + Number(b.appointmentPay) - salesOf(a) - Number(a.appointmentPay),
  );
  return new Map(ranked.map((d, i) => [d.doctorId, COLORS[i] ?? REST_COLOR]));
}

function ringOf(rows: Slice[]): Slice[] {
  const rest = rows.filter((r) => r.color === REST_COLOR);
  if (rest.length < 2) return rows;
  return [
    ...rows.filter((r) => r.color !== REST_COLOR),
    {
      id: 'rest',
      name: `${rest.length} other doctors`,
      value: rest.reduce((sum, r) => sum + r.value, 0),
      color: REST_COLOR,
      facts: rest.map((r) => [r.name, formatMoney(r.value)]),
    },
  ];
}

function SliceTooltip({
  active,
  payload,
  total,
}: {
  active?: boolean;
  payload?: { payload?: Slice }[];
  total: number;
}) {
  const slice = payload?.[0]?.payload;
  if (!active || !slice) return null;
  return (
    <div className="min-w-52 space-y-1 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <div className="flex items-center gap-2 font-semibold">
        <span className="size-2.5 rounded-full" style={{ background: slice.color }} />
        {slice.name}
      </div>
      <div className="flex justify-between gap-6 font-medium tabular-nums">
        <span>{formatMoney(slice.value)}</span>
        <span>{shareOf(slice.value, total)}</span>
      </div>
      {slice.facts.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-6 text-muted-foreground">
          <span>{label}</span>
          <span className="tabular-nums">{value}</span>
        </div>
      ))}
    </div>
  );
}

function ComparisonChart({ doctors, measure }: { doctors: DoctorTotals[]; measure: Measure }) {
  const colors = colorsByDoctor(doctors);
  const rows: Slice[] = doctors
    .map((d) => ({
      id: d.doctorId,
      name: d.doctor,
      value: valueOf(d, measure),
      color: colors.get(d.doctorId) ?? REST_COLOR,
      facts: factsOf(d, measure),
    }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  const ring = ringOf(rows);

  if (!rows.length)
    return (
      <p className="py-16 text-center text-sm text-muted-foreground">
        No doctor has {measure === 'sales' ? 'completed sales' : 'appointment payments'} in this period.
      </p>
    );
  return (
    <div className="grid items-center gap-8 md:grid-cols-[18rem_minmax(0,1fr)]">
      <div className="relative h-72">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={ring}
              dataKey="value"
              nameKey="name"
              innerRadius="62%"
              outerRadius="94%"
              startAngle={90}
              endAngle={-270}
              paddingAngle={ring.length > 1 ? 1 : 0}
              stroke="var(--card)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {ring.map((s) => (
                <Cell key={s.id} fill={s.color} />
              ))}
            </Pie>
            <Tooltip content={<SliceTooltip total={total} />} wrapperStyle={{ zIndex: 10 }} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-muted-foreground">{MEASURES[measure]}</span>
          <span className="text-xl font-semibold tabular-nums">{formatCompactMoney(total)}</span>
        </div>
      </div>
      <div>
        <ol className="divide-y">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: r.color }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{r.name}</span>
                <span className="block text-xs text-muted-foreground tabular-nums">
                  {r.facts.map(([label, value]) => `${label} ${value}`).join(' · ')}
                </span>
              </span>
              <span className="font-semibold tabular-nums">{formatMoney(r.value)}</span>
              <span className="w-14 text-right text-xs text-muted-foreground tabular-nums">
                {shareOf(r.value, total)}
              </span>
            </li>
          ))}
        </ol>
        <div className="flex items-center gap-3 border-t pt-3 text-sm font-semibold">
          <span className="flex-1">Total</span>
          <span className="tabular-nums">{formatMoney(total)}</span>
          <span className="w-14 text-right text-xs font-normal text-muted-foreground">100%</span>
        </div>
      </div>
    </div>
  );
}

export function DoctorComparison({
  year,
  period,
  overview,
}: {
  year: number;
  period: DashboardPeriod;
  overview: DashboardData;
}) {
  const [measure, setMeasure] = useState<Measure>('appointments');
  const [picked, setPicked] = useState<string | null>(null);
  const query = useDashboard(year, picked ? monthPeriod(picked, overview.date) : period);
  const data = query.currentData;
  const label = picked ? formatDate(`${picked}-01`, 'MMMM yyyy') : periodLabel(overview);

  return (
    <section className="rounded-xl border bg-card shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold">Doctors comparison</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {label}, every branch.{' '}
            {measure === 'sales' ? 'Completed office and online sales.' : 'Appointment payments received.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {(Object.keys(MEASURES) as Measure[]).map((key) => (
            <label
              key={key}
              className="flex cursor-pointer items-center gap-2 text-xs font-medium select-none"
            >
              <Checkbox checked={measure === key} onCheckedChange={() => setMeasure(key)} />
              {MEASURES[key]}
            </label>
          ))}
          <MonthFilter
            month={picked ?? (isCustomPeriod(overview) ? '' : overview.month)}
            picked={picked !== null}
            current={overview.month}
            onChange={setPicked}
          />
        </div>
      </header>
      <div className="p-5">
        {data ? (
          <ComparisonChart doctors={data.doctorComparison ?? []} measure={measure} />
        ) : query.error ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <Skeleton className="h-72 w-full rounded-lg" />
        )}
      </div>
    </section>
  );
}

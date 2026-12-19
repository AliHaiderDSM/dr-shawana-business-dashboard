import { Building2, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { formatCompactMoney, formatCount, formatDate, formatMoney, isoDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDashboard, type DashboardData, type DashboardPeriod } from '@redux/features/home';
import type { VisitingDoctorFigures } from '@redux/features/visiting-doctors';
import { isCustomPeriod, periodLabel } from './constants';

type BranchGroup = NonNullable<DashboardData['doctorsByBranch']>[number];
type BranchTotals = NonNullable<DashboardData['byBranch']>[number];
type DoctorFigures = BranchGroup['doctors'][number];

const SALES_BAR = 'bg-chart-1';
const APPOINTMENT_BAR = 'bg-chart-2';
const ROW = 'grid grid-cols-[8.5rem_minmax(0,1fr)_6rem] items-center gap-x-3';
const SCALE_STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

function scaleMax(values: number[]) {
  const highest = Math.max(1000, ...values);
  const unit = 10 ** Math.floor(Math.log10(highest));
  return (SCALE_STEPS.find((step) => step * unit >= highest) ?? 10) * unit;
}

function shiftMonth(month: string, by: number) {
  const [year, no] = month.split('-').map(Number);
  return isoDate(new Date(year!, no! - 1 + by, 1)).slice(0, 7);
}

function monthPeriod(month: string, today: string): DashboardPeriod {
  const [year, no] = month.split('-').map(Number);
  const last = isoDate(new Date(year!, no!, 0));
  return { from: `${month}-01`, to: last > today ? today : last };
}

function AmountBar({
  label,
  value,
  max,
  bar,
  thin = false,
}: {
  label: ReactNode;
  value: number;
  max: number;
  bar: string;
  thin?: boolean;
}) {
  const width = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div className={ROW}>
      <span className={cn('truncate text-left text-xs', thin ? 'text-muted-foreground' : 'font-medium')}>
        {label}
      </span>
      <span className={cn('block overflow-hidden rounded-sm bg-muted', thin ? 'h-2' : 'h-3')}>
        <span
          className={cn('block h-full rounded-r-sm transition-[width] duration-500', bar)}
          style={{ width: `${width}%`, minWidth: value > 0 ? 3 : 0 }}
        />
      </span>
      <span
        className={cn(
          'text-right text-xs tabular-nums',
          thin ? 'text-muted-foreground' : 'font-semibold',
          value === 0 && 'font-normal text-muted-foreground',
        )}
      >
        {formatMoney(value)}
      </span>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-6">
      <span className="opacity-75">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}

function HoverBar({
  title,
  facts,
  ...bar
}: ComponentProps<typeof AmountBar> & { title: string; facts: [label: string, value: string][] }) {
  return (
    <Tooltip delayDuration={0} disableHoverableContent>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="-mx-2 block w-[calc(100%+1rem)] cursor-default rounded-md px-2 py-1.5 transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <AmountBar {...bar} />
        </button>
      </TooltipTrigger>
      <TooltipContent
        side="top"
        sideOffset={4}
        className="pointer-events-none min-w-56 space-y-1 py-2 data-[state=closed]:animate-none"
      >
        <div className="font-semibold">{title}</div>
        {facts.map(([label, value]) => (
          <Fact key={label} label={label} value={value} />
        ))}
      </TooltipContent>
    </Tooltip>
  );
}

function DoctorBar({ doctor, max }: { doctor: DoctorFigures; max: number }) {
  return (
    <HoverBar
      label={doctor.doctor}
      value={Number(doctor.revenue)}
      max={max}
      bar={APPOINTMENT_BAR}
      thin
      title={doctor.doctor}
      facts={[
        ['Appointment pay', formatMoney(doctor.revenue)],
        ['Appointments', formatCount(doctor.appointments)],
        ['Sales to their patients', formatMoney(doctor.patientSales)],
        [`Commission (${Number(doctor.commissionPercent)}%)`, formatMoney(doctor.commission)],
      ]}
    />
  );
}

function ScaleAxis({ max }: { max: number }) {
  return (
    <div className={cn(ROW, 'text-[11px] text-muted-foreground tabular-nums')} aria-hidden>
      <span />
      <span className="flex justify-between border-t pt-1">
        <span>0</span>
        <span>{formatCompactMoney(max / 2)}</span>
        <span>{formatCompactMoney(max)}</span>
      </span>
      <span />
    </div>
  );
}

function VisitingShare({ figures, branch }: { figures: VisitingDoctorFigures; branch: string }) {
  const share = figures.branches.find((b) => b.branch === branch && b.active);
  if (!share) return null;
  return (
    <Link
      to={`/visiting-doctors/${figures.doctorId}`}
      className="block rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground tabular-nums transition-colors hover:bg-accent"
    >
      <span className="font-semibold text-foreground">{figures.doctor}</span>’s part of this branch:{' '}
      {formatMoney(share.officeSales)} office sales, {formatMoney(share.appointmentPayments)} appointment pay
      {Number(share.estimatedSales) > 0 ? ' (sales partly estimated)' : ''}
    </Link>
  );
}

const paidDoctors = (group: BranchGroup) =>
  group.doctors.filter((d) => Number(d.revenue) > 0).sort((a, b) => Number(b.revenue) - Number(a.revenue));

function BranchCard({
  group,
  totals,
  visiting,
  max,
}: {
  group: BranchGroup;
  totals?: BranchTotals;
  visiting: VisitingDoctorFigures[];
  max: number;
}) {
  const doctors = paidDoctors(group);
  return (
    <section className="flex flex-col rounded-xl border bg-card shadow-xs">
      <header className="flex items-center gap-3 px-5 pt-4 pb-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground">
          <Building2 className="size-4" />
        </span>
        <h4 className="min-w-0 flex-1 truncate text-sm font-semibold">{group.name}</h4>
        <span className="rounded-md border px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
          {group.branch}
        </span>
      </header>
      <div className="flex flex-1 flex-col px-5 pb-4">
        <div>
          <HoverBar
            label="Office sales"
            value={Number(totals?.officeSalesMonth ?? 0)}
            max={max}
            bar={SALES_BAR}
            title={group.name}
            facts={[
              ['Office sales', formatMoney(totals?.officeSalesMonth ?? 0)],
              ['Online sales', formatMoney(totals?.onlineSalesMonth ?? 0)],
              ['All sales', formatMoney(totals?.salesMonth ?? 0)],
            ]}
          />
          <HoverBar
            label="Appointment pay"
            value={Number(totals?.appointmentsMonth ?? 0)}
            max={max}
            bar={APPOINTMENT_BAR}
            title={group.name}
            facts={[
              ['Appointment pay', formatMoney(totals?.appointmentsMonth ?? 0)],
              ['Appointments', formatCount(totals?.appointments ?? 0)],
              ['Doctors with payments', formatCount(doctors.length)],
            ]}
          />
        </div>
        {doctors.length ? (
          <div className="mt-2 border-t pt-2">
            {doctors.map((d) => (
              <DoctorBar key={d.doctorId} doctor={d} max={max} />
            ))}
          </div>
        ) : null}
        <div className="mt-auto space-y-3 pt-2">
          <ScaleAxis max={max} />
          {visiting.map((v) => (
            <VisitingShare key={v.doctorId} figures={v} branch={group.branch} />
          ))}
        </div>
      </div>
    </section>
  );
}

function MonthFilter({
  month,
  picked,
  current,
  onChange,
}: {
  month: string;
  picked: boolean;
  current: string;
  onChange: (month: string | null) => void;
}) {
  const from = month || current;
  return (
    <div className="flex items-center gap-1">
      {picked ? (
        <Button
          variant="ghost"
          size="icon"
          className="size-9"
          aria-label="Follow the dashboard dates again"
          title="Follow the dashboard dates again"
          onClick={() => onChange(null)}
        >
          <X />
        </Button>
      ) : null}
      <Button
        variant="outline"
        size="icon"
        className="size-9"
        aria-label="Previous month"
        onClick={() => onChange(shiftMonth(from, -1))}
      >
        <ChevronLeft />
      </Button>
      <Input
        type="month"
        aria-label="Month"
        className="h-9 w-40"
        value={month}
        max={current}
        onChange={(e) => onChange(e.target.value && e.target.value <= current ? e.target.value : null)}
      />
      <Button
        variant="outline"
        size="icon"
        className="size-9"
        aria-label="Next month"
        disabled={from >= current}
        onClick={() => onChange(shiftMonth(from, 1))}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}

function LegendItem({ bar, label }: { bar: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn('size-2.5 rounded-xs', bar)} />
      {label}
    </span>
  );
}

export function BranchDoctors({
  year,
  period,
  overview,
}: {
  year: number;
  period: DashboardPeriod;
  overview: DashboardData;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const query = useDashboard(year, picked ? monthPeriod(picked, overview.date) : period);
  const data = query.currentData;
  const groups = data?.doctorsByBranch ?? [];
  const totalsOf = new Map((data?.byBranch ?? []).map((b) => [b.branch, b]));
  const max = scaleMax(
    groups.flatMap((g) => {
      const totals = totalsOf.get(g.branch);
      return [
        Number(totals?.officeSalesMonth ?? 0),
        Number(totals?.appointmentsMonth ?? 0),
        ...g.doctors.map((d) => Number(d.revenue)),
      ];
    }),
  );
  const label = picked ? formatDate(`${picked}-01`, 'MMMM yyyy') : periodLabel(overview);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">By Branch</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {label}. Sales count once fully paid and approved. Every bar uses the same scale.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <LegendItem bar={SALES_BAR} label="Office sales" />
            <LegendItem bar={APPOINTMENT_BAR} label="Appointment pay" />
          </div>
          <MonthFilter
            month={picked ?? (isCustomPeriod(overview) ? '' : overview.month)}
            picked={picked !== null}
            current={overview.month}
            onChange={setPicked}
          />
        </div>
      </div>
      {query.error && !data ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !data ? (
        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-52 rounded-xl" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-xl border bg-card py-12 text-center text-sm text-muted-foreground">
          No doctor activity in {label}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {groups.map((group) => (
            <BranchCard
              key={group.branch}
              group={group}
              totals={totalsOf.get(group.branch)}
              visiting={data.visitingDoctors ?? []}
              max={max}
            />
          ))}
        </div>
      )}
    </section>
  );
}

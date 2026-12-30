import { Building2 } from 'lucide-react';
import { type ReactNode } from 'react';
import { Link } from 'react-router';
import { AnimatedMoney, AnimateInView, useGrowIn } from '@/components/shared/animated-value';
import { ErrorState } from '@/components/shared/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCompactMoney, formatCount, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDashboard, type DashboardData, type DashboardPeriod } from '@redux/features/home';
import type { VisitingDoctorFigures } from '@redux/features/visiting-doctors';
import { belongsToBranch, sumParts, type ContributionPart } from './contribution';
import { FactsTooltip, type Facts } from './facts-tooltip';
import { SectionPeriodFilter, useSectionPeriod } from './section-period-filter';

type BranchGroup = NonNullable<DashboardData['doctorsByBranch']>[number];
type BranchTotals = NonNullable<DashboardData['byBranch']>[number];
type DoctorFigures = BranchGroup['doctors'][number];

const OFFICE_BAR = 'bg-revenue-office';
const APPOINTMENT_BAR = 'bg-revenue-appointments';
const ONLINE_BAR = 'bg-revenue-online';
const ROW = 'grid grid-cols-[8.5rem_minmax(0,1fr)_6rem] items-center gap-x-3';
const SCALE_STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

function scaleMax(values: number[]) {
  const highest = Math.max(1000, ...values);
  const unit = 10 ** Math.floor(Math.log10(highest));
  return (SCALE_STEPS.find((step) => step * unit >= highest) ?? 10) * unit;
}

interface Measure {
  value: number;
  bar: string;
  max: number;
  muted?: boolean;
}

function MeasureLine({ value, bar, max, muted = false }: Measure) {
  const grown = useGrowIn();
  return (
    <span className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-x-3">
      <span className="block h-2 overflow-hidden rounded-sm bg-bar-track">
        <span
          className={cn('block h-full rounded-r-sm transition-[width] duration-700 ease-out', bar)}
          style={{
            width: grown ? `${Math.min(100, Math.max(0, (value / max) * 100))}%` : 0,
            minWidth: grown && value > 0 ? 3 : 0,
          }}
        />
      </span>
      <span
        className={cn(
          'text-right text-xs tabular-nums',
          muted ? 'text-muted-foreground' : 'font-semibold',
          value === 0 && 'font-normal text-muted-foreground',
        )}
      >
        <AnimatedMoney value={value} />
      </span>
    </span>
  );
}

function HoverFacts({
  title,
  facts,
  className,
  children,
}: {
  title: string;
  facts: Facts;
  className?: string;
  children: ReactNode;
}) {
  return (
    <FactsTooltip title={title} facts={facts}>
      <button
        type="button"
        className={cn(
          '-mx-2 block w-[calc(100%+1rem)] cursor-default rounded-md px-2 transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
          className,
        )}
      >
        {children}
      </button>
    </FactsTooltip>
  );
}

function HoverBar({
  label,
  title,
  facts,
  ...measure
}: Measure & { label: string; title: string; facts: Facts }) {
  return (
    <HoverFacts title={title} facts={facts} className="py-1.5">
      <span className={ROW}>
        <span className="truncate text-left text-xs font-medium">{label}</span>
        <span className="col-span-2">
          <MeasureLine {...measure} />
        </span>
      </span>
    </HoverFacts>
  );
}

const billFacts = (doctor: DoctorFigures): Facts => [
  ['Billed amount', formatMoney(doctor.patientSales)],
  ...(doctor.bills ?? []).map(({ branch, amount }): [string, string] => [
    branch ? `– completed in ${branch}` : '– not completed yet',
    formatMoney(amount),
  ]),
];

function DoctorBar({ part, figures, max }: { part: ContributionPart; figures?: DoctorFigures; max: number }) {
  const name = part.doctor ?? '';
  const office = Number(part.officeSales);
  const online = Number(part.onlineSales);
  const appointmentPay = Number(part.appointmentPay);
  const lines: { value: number; bar: string; facts: Facts }[] = [
    { value: office, bar: OFFICE_BAR, facts: [['Office sales', formatMoney(office)]] },
    { value: online, bar: ONLINE_BAR, facts: [['Online payments received', formatMoney(online)]] },
    {
      value: appointmentPay,
      bar: APPOINTMENT_BAR,
      facts: [
        ['Appointment pay', formatMoney(appointmentPay)],
        ['Appointments', formatCount(figures?.appointments ?? part.appointments)],
      ],
    },
  ];
  const sum = office + online + appointmentPay;
  const total = formatMoney(sum);
  return (
    <div className={cn(ROW, 'py-1.5')}>
      <span className="truncate text-xs text-muted-foreground" title={name}>
        {name}
      </span>
      <div className="col-span-2">
        {lines.map(({ value, bar, facts }) => (
          <HoverFacts key={bar} title={name} facts={facts} className="py-0.5">
            <MeasureLine value={value} bar={bar} max={max} muted />
          </HoverFacts>
        ))}
        <HoverFacts
          title={name}
          facts={[['Total', total], ...(figures ? billFacts(figures) : [])]}
          className="py-0.5"
        >
          <span className="flex justify-between gap-3 text-xs font-semibold tabular-nums">
            <span>Total</span>
            <span>
              <AnimatedMoney value={sum} />
            </span>
          </span>
        </HoverFacts>
        {figures ? (
          <div className="flex justify-between gap-3 py-0.5 text-xs text-muted-foreground tabular-nums">
            <span>Commission ({Number(figures.commissionPercent)}%)</span>
            <span>
              <AnimatedMoney value={figures.commission} />
            </span>
          </div>
        ) : null}
      </div>
    </div>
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

function BranchCard({
  group,
  totals,
  parts,
  visiting,
  max,
}: {
  group: BranchGroup;
  totals?: BranchTotals;
  parts: ContributionPart[];
  visiting: VisitingDoctorFigures[];
  max: number;
}) {
  const doctors = parts.toSorted((a, b) => Number(b.appointmentPay) - Number(a.appointmentPay));
  const officeSales = sumParts(parts, 'officeSales');
  const appointmentPay = sumParts(parts, 'appointmentPay');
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
            value={officeSales}
            bar={OFFICE_BAR}
            max={max}
            title={group.name}
            facts={[['Office sales', formatMoney(officeSales)]]}
          />
          <HoverBar
            label="Appointment pay"
            value={appointmentPay}
            bar={APPOINTMENT_BAR}
            max={max}
            title={group.name}
            facts={[
              ['Appointment pay', formatMoney(appointmentPay)],
              ['Appointments', formatCount(totals?.appointments ?? 0)],
              ['Doctors with payments', formatCount(doctors.length)],
            ]}
          />
          <div className="mt-1 flex justify-between gap-3 border-t pt-2 text-sm font-semibold">
            <span>
              Total <span className="text-xs font-normal text-muted-foreground">without online sales</span>
            </span>
            <span className="tabular-nums">
              <AnimatedMoney value={officeSales + appointmentPay} />
            </span>
          </div>
        </div>
        {doctors.length ? (
          <div className="mt-2 border-t pt-2">
            {doctors.map((part) => (
              <DoctorBar
                key={part.doctorId}
                part={part}
                figures={group.doctors.find((d) => d.doctorId === part.doctorId)}
                max={max}
              />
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
  lastCard,
}: {
  year: number;
  period: DashboardPeriod;
  overview: DashboardData;
  lastCard?: (shown: DashboardData) => ReactNode;
}) {
  const section = useSectionPeriod(overview, period);
  const query = useDashboard(year, section.period);
  const data = query.data;
  const refreshing = query.isFetching && !query.currentData;
  const groups = data?.doctorsByBranch ?? [];
  const totalsOf = new Map((data?.byBranch ?? []).map((b) => [b.branch, b]));
  const partsOf = new Map(
    (data?.contribution?.branches ?? []).map((b) => [b.branch, b.parts.filter(belongsToBranch)]),
  );
  const max = scaleMax(
    groups.flatMap((g) => {
      const parts = partsOf.get(g.branch) ?? [];
      return [
        sumParts(parts, 'officeSales'),
        ...parts.map((part) => Number(part.onlineSales)),
        sumParts(parts, 'appointmentPay'),
      ];
    }),
  );
  const label = section.label;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">By Branch</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {label}. Sales count once fully paid and approved. Online sales are shown under each doctor. Sales
            outside these doctors are under Other in Revenue contribution. Every bar uses the same scale.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <LegendItem bar={OFFICE_BAR} label="Office sales" />
            <LegendItem bar={ONLINE_BAR} label="Online sales" />
            <LegendItem bar={APPOINTMENT_BAR} label="Appointment pay" />
          </div>
          <SectionPeriodFilter overview={overview} picked={section.picked} onChange={section.setPicked} />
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
        <AnimateInView
          className={cn(
            'grid gap-4 transition-opacity lg:grid-cols-2 2xl:grid-cols-3',
            refreshing && 'opacity-70',
          )}
        >
          {groups.map((group) => (
            <BranchCard
              key={group.branch}
              group={group}
              totals={totalsOf.get(group.branch)}
              parts={partsOf.get(group.branch) ?? []}
              visiting={data.visitingDoctors ?? []}
              max={max}
            />
          ))}
          {lastCard?.(data)}
        </AnimateInView>
      )}
      {data && groups.length === 0 ? lastCard?.(data) : null}
    </section>
  );
}

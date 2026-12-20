import { Building2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ErrorState } from '@/components/shared/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { formatCompactMoney, formatCount, formatDate, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDashboard, type DashboardData, type DashboardPeriod } from '@redux/features/home';
import type { VisitingDoctorFigures } from '@redux/features/visiting-doctors';
import { isCustomPeriod, monthPeriod, periodLabel } from './constants';
import { MonthFilter } from './month-filter';

type BranchGroup = NonNullable<DashboardData['doctorsByBranch']>[number];
type BranchTotals = NonNullable<DashboardData['byBranch']>[number];
type ContributionPart = NonNullable<DashboardData['contribution']>['branches'][number]['parts'][number];
type DoctorFigures = BranchGroup['doctors'][number];

const SALES_BAR = 'bg-chart-1';
const APPOINTMENT_BAR = 'bg-chart-2';
const DOCTOR_SALES_BAR = 'bg-chart-3';
const ONLINE_BAR = 'bg-chart-4';
const ROW = 'grid grid-cols-[8.5rem_minmax(0,1fr)_6rem] items-center gap-x-3';
const SCALE_STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

function scaleMax(values: number[]) {
  const highest = Math.max(1000, ...values);
  const unit = 10 ** Math.floor(Math.log10(highest));
  return (SCALE_STEPS.find((step) => step * unit >= highest) ?? 10) * unit;
}

type Facts = [label: string, value: string][];

interface Measure {
  value: number;
  bar: string;
  max: number;
  thin?: boolean;
}

function MeasureLine({ value, bar, max, thin = false }: Measure) {
  return (
    <span className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-x-3">
      <span className={cn('block overflow-hidden rounded-sm bg-muted', thin ? 'h-2' : 'h-3')}>
        <span
          className={cn('block h-full rounded-r-sm transition-[width] duration-500', bar)}
          style={{
            width: `${Math.min(100, Math.max(0, (value / max) * 100))}%`,
            minWidth: value > 0 ? 3 : 0,
          }}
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
    </span>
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
    <Tooltip delayDuration={0} disableHoverableContent>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cn(
            '-mx-2 block w-[calc(100%+1rem)] cursor-default rounded-md px-2 transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
            className,
          )}
        >
          {children}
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

function HoverBar({
  label,
  title,
  facts,
  thin = false,
  ...measure
}: Measure & { label: string; title: string; facts: Facts }) {
  return (
    <HoverFacts title={title} facts={facts} className="py-1.5">
      <span className={ROW}>
        <span className={cn('truncate text-left text-xs', thin ? 'text-muted-foreground' : 'font-medium')}>
          {label}
        </span>
        <span className="col-span-2">
          <MeasureLine {...measure} thin={thin} />
        </span>
      </span>
    </HoverFacts>
  );
}

const billFacts = (doctor: DoctorFigures) =>
  (doctor.bills ?? []).map(({ branch, amount }): [string, string] => [
    branch ? `– completed in ${branch}` : '– not completed yet',
    formatMoney(amount),
  ]);

function DoctorBar({ doctor, max }: { doctor: DoctorFigures; max: number }) {
  const office = Number(doctor.officeSales ?? 0);
  const online = Number(doctor.onlineSales ?? 0);
  const appointmentPay = Number(doctor.revenue);
  const lines: { value: number; bar: string; facts: Facts }[] = [
    { value: office, bar: DOCTOR_SALES_BAR, facts: [['Office sales', formatMoney(office)]] },
    { value: online, bar: ONLINE_BAR, facts: [['Online payments received', formatMoney(online)]] },
    {
      value: appointmentPay,
      bar: APPOINTMENT_BAR,
      facts: [
        ['Appointment pay', formatMoney(appointmentPay)],
        ['Appointments', formatCount(doctor.appointments)],
      ],
    },
  ];
  const total = formatMoney(office + online + appointmentPay);
  return (
    <div className={cn(ROW, 'py-1.5')}>
      <span className="truncate text-xs text-muted-foreground" title={doctor.doctor}>
        {doctor.doctor}
      </span>
      <div className="col-span-2">
        {lines.map(({ value, bar, facts }) => (
          <HoverFacts key={bar} title={doctor.doctor} facts={facts} className="py-0.5">
            <MeasureLine value={value} bar={bar} max={max} thin />
          </HoverFacts>
        ))}
        <HoverFacts
          title={doctor.doctor}
          facts={[
            ['Total', total],
            ['Billed amount', formatMoney(doctor.patientSales)],
            ...billFacts(doctor),
            [`Commission (${Number(doctor.commissionPercent)}%)`, formatMoney(doctor.commission)],
          ]}
          className="py-0.5"
        >
          <span className="flex justify-between gap-3 text-xs font-semibold tabular-nums">
            <span>Total</span>
            <span>{total}</span>
          </span>
        </HoverFacts>
      </div>
    </div>
  );
}

function OtherSales({ sales, max }: { sales: NonNullable<BranchGroup['otherOfficeSales']>; max: number }) {
  const shared = Number(sales.sharedAmount);
  return (
    <>
      {sales.parts.length ? (
        <HoverBar
          label="Other office sales"
          value={Number(sales.amount)}
          bar={DOCTOR_SALES_BAR}
          max={max}
          thin
          title="Office sales outside the doctors above"
          facts={sales.parts.map(({ doctor, amount }) => [doctor ?? 'No doctor', formatMoney(amount)])}
        />
      ) : null}
      {shared !== 0 ? (
        <p className="pt-1 text-[11px] text-muted-foreground">
          {formatMoney(shared)} is counted under more than one doctor, because the patient saw both.
        </p>
      ) : null}
    </>
  );
}

const onlineOf = (parts: ContributionPart[]) =>
  parts.reduce((total, part) => total + Number(part.onlineSales), 0);

function OtherOnlineSales({ parts, max }: { parts: ContributionPart[]; max: number }) {
  const selling = parts
    .filter((part) => Number(part.onlineSales) !== 0)
    .sort((a, b) => Number(b.onlineSales) - Number(a.onlineSales));
  if (!selling.length) return null;
  return (
    <HoverBar
      label="Other online sales"
      value={onlineOf(selling)}
      bar={ONLINE_BAR}
      max={max}
      thin
      title="Online sales outside the doctors above"
      facts={selling.map((part) => [part.doctor ?? 'No doctor', formatMoney(part.onlineSales)])}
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
  const doctors = paidDoctors(group);
  const officeSales = Number(totals?.officeSalesMonth ?? 0);
  const appointmentPay = Number(totals?.appointmentsMonth ?? 0);
  const onlineSales = onlineOf(parts);
  const otherParts = parts.filter((part) => !doctors.some((d) => d.doctorId === part.doctorId));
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
            bar={SALES_BAR}
            max={max}
            title={group.name}
            facts={[['Office sales', formatMoney(officeSales)]]}
          />
          <HoverBar
            label="Online sales"
            value={onlineSales}
            bar={ONLINE_BAR}
            max={max}
            title={group.name}
            facts={[
              ['Online sales', formatMoney(onlineSales)],
              ['Online orders booked here', formatMoney(totals?.onlineSalesMonth ?? 0)],
            ]}
          />
          <HoverBar
            label="Appointment pay"
            value={appointmentPay}
            bar={APPOINTMENT_BAR}
            max={max}
            title={group.name}
            facts={[
              ['Appointment pay', formatMoney(totals?.appointmentsMonth ?? 0)],
              ['Appointments', formatCount(totals?.appointments ?? 0)],
              ['Doctors with payments', formatCount(doctors.length)],
            ]}
          />
          <div className="mt-1 flex justify-between gap-3 border-t pt-2 text-sm font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{formatMoney(officeSales + onlineSales + appointmentPay)}</span>
          </div>
        </div>
        {doctors.length ? (
          <div className="mt-2 border-t pt-2">
            {doctors.map((d) => (
              <DoctorBar key={d.doctorId} doctor={d} max={max} />
            ))}
            {group.otherOfficeSales ? <OtherSales sales={group.otherOfficeSales} max={max} /> : null}
            <OtherOnlineSales parts={otherParts} max={max} />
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
  const partsOf = new Map((data?.contribution?.branches ?? []).map((b) => [b.branch, b.parts]));
  const max = scaleMax(
    groups.flatMap((g) => {
      const totals = totalsOf.get(g.branch);
      return [
        Number(totals?.officeSalesMonth ?? 0),
        Number(totals?.appointmentsMonth ?? 0),
        onlineOf(partsOf.get(g.branch) ?? []),
        ...paidDoctors(g).flatMap((d) => [
          Number(d.revenue),
          Number(d.officeSales ?? 0),
          Number(d.onlineSales ?? 0),
        ]),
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
            {label}. Sales count once fully paid and approved, online sales in the branch of the doctor. Every
            bar uses the same scale.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <LegendItem bar={SALES_BAR} label="Office sales" />
            <LegendItem bar={ONLINE_BAR} label="Online sales" />
            <LegendItem bar={APPOINTMENT_BAR} label="Appointment pay" />
            <LegendItem bar={DOCTOR_SALES_BAR} label="Doctor’s office sales" />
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
              parts={partsOf.get(group.branch) ?? []}
              visiting={data.visitingDoctors ?? []}
              max={max}
            />
          ))}
        </div>
      )}
    </section>
  );
}

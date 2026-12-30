import { AnimatedMoney, AnimateInView, useGrowIn } from '@/components/shared/animated-value';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { ErrorState } from '@/components/shared/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCompactMoney, formatCount, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDashboard, type DashboardData, type DashboardPeriod } from '@redux/features/home';
import {
  belongsToBranch,
  sumParts,
  type BranchShare,
  type Contribution,
  type ContributionPart,
  type MoneyKey,
} from './contribution';
import { FactsTooltip, type Facts } from './facts-tooltip';
import { SectionPeriodFilter, useSectionPeriod } from './section-period-filter';

type Kind = 'appointments' | 'office' | 'online';

interface Row {
  id: string;
  name: string;
  note?: string;
  part: ContributionPart;
}

interface Group {
  id: string;
  name: string;
  amount: number;
  rows: Row[];
}

const OTHER = 'other';
const KINDS: Record<Kind, { label: string; color: string; amountKey: MoneyKey }> = {
  appointments: { label: 'Appointments', color: 'var(--revenue-appointments)', amountKey: 'appointmentPay' },
  office: { label: 'Office sales', color: 'var(--revenue-office)', amountKey: 'officeSales' },
  online: { label: 'Online sales', color: 'var(--revenue-online)', amountKey: 'onlineSales' },
};

const percent = (value: number, total: number, digits = 1) =>
  total > 0 ? `${((value / total) * 100).toFixed(digits)}%` : '—';

const segmentsOf = (parts: ContributionPart[]) =>
  (Object.keys(KINDS) as Kind[])
    .map((kind) => ({ kind, value: sumParts(parts, KINDS[kind].amountKey) }))
    .filter(({ value }) => value !== 0);

const groupOf = (id: string, name: string, rows: Row[]): Group => ({
  id,
  name,
  amount: sumParts(
    rows.map((row) => row.part),
    'amount',
  ),
  rows: rows.sort((a, b) => Number(b.part.amount) - Number(a.part.amount)),
});

function branchGroups(branches: BranchShare[]) {
  return branches
    .map((share) =>
      groupOf(
        share.branch,
        share.name,
        share.parts
          .filter(belongsToBranch)
          .map((part) => ({ id: part.doctorId ?? '', name: part.doctor ?? '', part })),
      ),
    )
    .filter((group) => group.rows.length > 0)
    .sort((a, b) => b.amount - a.amount);
}

function otherGroup(branches: BranchShare[]) {
  const parts = branches.flatMap((share) =>
    share.parts.filter((part) => !belongsToBranch(part)).map((part) => ({ share, part })),
  );
  const unassigned = parts.filter(({ part }) => !part.doctorId).map(({ part }) => part);
  const rows: Row[] = parts
    .filter(({ part }) => part.doctorId)
    .map(({ share, part }) => ({
      id: `${share.branch}-${part.doctorId}`,
      name: part.doctor ?? '',
      note: share.name,
      part,
    }));
  if (unassigned.length)
    rows.push({
      id: 'none',
      name: 'No doctor',
      part: {
        doctorId: null,
        doctor: null,
        amount: String(sumParts(unassigned, 'amount')),
        appointmentPay: String(sumParts(unassigned, 'appointmentPay')),
        officeSales: String(sumParts(unassigned, 'officeSales')),
        onlineSales: String(sumParts(unassigned, 'onlineSales')),
        appointments: 0,
      },
    });
  return rows.length ? groupOf(OTHER, 'Other', rows) : null;
}

function SegmentLabel({ value }: { value: number }) {
  const full = formatCompactMoney(value).replace(/^\D+/, '');
  const short = full.replace(/^\d+\.\d+(?=K)/, (number) => String(Math.round(Number(number))));
  return (
    <>
      <span className="hidden @min-[2.75rem]:inline">{full}</span>
      <span className="hidden @min-[1.875rem]:inline @min-[2.75rem]:hidden">{short}</span>
    </>
  );
}

const countOf = (part: ContributionPart) => part.appointments ?? 0;

const labelOf = (kind: Kind, parts: ContributionPart[]) => {
  const count = kind === 'appointments' ? parts.reduce((total, part) => total + countOf(part), 0) : 0;
  return `${KINDS[kind].label}${count > 0 ? ` (${formatCount(count)})` : ''}`;
};

function factsOf(kind: Kind, rows: Row[]): Facts {
  const { amountKey } = KINDS[kind];
  const facts: Facts = [
    [
      labelOf(
        kind,
        rows.map((row) => row.part),
      ),
      formatMoney(
        sumParts(
          rows.map((row) => row.part),
          amountKey,
        ),
      ),
    ],
  ];
  if (rows.length === 1) return facts;
  return facts.concat(
    rows
      .filter(({ part }) => Number(part[amountKey]) !== 0)
      .sort((a, b) => Number(b.part[amountKey]) - Number(a.part[amountKey]))
      .map(({ name, note, part }) => [
        `– ${name}${note ? `, ${note}` : ''}${kind === 'appointments' && countOf(part) > 0 ? ` (${formatCount(countOf(part))})` : ''}`,
        formatMoney(part[amountKey]),
      ]),
  );
}

function Sources({ row }: { row: Row }) {
  const kinds = (Object.keys(KINDS) as Kind[]).filter(
    (kind) =>
      Number(row.part[KINDS[kind].amountKey]) !== 0 || (kind === 'appointments' && countOf(row.part) > 0),
  );
  return (
    <div className="mt-1 flex flex-wrap gap-x-1 text-xs text-muted-foreground tabular-nums">
      {kinds.map((kind, index) => (
        <span key={kind}>
          {index > 0 ? '· ' : null}
          <FactsTooltip title={row.name} facts={factsOf(kind, [row])}>
            <span className="cursor-default hover:text-foreground">
              {labelOf(kind, [row.part])} {formatMoney(row.part[KINDS[kind].amountKey])}
            </span>
          </FactsTooltip>
        </span>
      ))}
    </div>
  );
}

function StackedBar({
  title,
  rows,
  max,
  className,
  labelled = false,
}: {
  title: string;
  rows: Row[];
  max: number;
  className: string;
  labelled?: boolean;
}) {
  const grown = useGrowIn();
  const segments = segmentsOf(rows.map((row) => row.part)).filter(({ value }) => value > 0);
  const filled = segments.reduce((total, { value }) => total + value, 0);
  return (
    <span className={cn('block overflow-hidden rounded-full bg-bar-track', className)}>
      <span
        className="flex h-full gap-0.5 overflow-hidden rounded-full transition-[width] duration-700 ease-out"
        style={{
          width: grown && max > 0 ? `${Math.min(100, (filled / max) * 100)}%` : 0,
          minWidth: grown && filled > 0 ? segments.length * 6 : 0,
        }}
      >
        {segments.map(({ kind, value }) => (
          <FactsTooltip key={kind} title={title} facts={factsOf(kind, rows)}>
            <span
              className="@container flex min-w-1 basis-0 items-center justify-center overflow-hidden text-[11px] leading-none font-semibold whitespace-nowrap text-primary-foreground tabular-nums transition-opacity hover:opacity-80"
              style={{ flexGrow: value, background: KINDS[kind].color }}
            >
              {labelled ? <SegmentLabel value={value} /> : null}
            </span>
          </FactsTooltip>
        ))}
      </span>
    </span>
  );
}

function GroupRow({
  group,
  highest,
  total,
  open,
  onToggle,
}: {
  group: Group;
  highest: number;
  total: number;
  open: boolean;
  onToggle: () => void;
}) {
  const { amount } = group;
  const detailId = `contribution-${group.id}`;
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={detailId}
        onClick={onToggle}
        className="block w-full rounded-md text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span className="flex items-center justify-between gap-3 text-sm font-semibold">
          <span className="truncate">{group.name}</span>
          <span className="flex items-center gap-2 tabular-nums">
            <AnimatedMoney value={amount} />
            <span className="w-12 text-right text-xs font-medium text-muted-foreground">
              {percent(amount, total)}
            </span>
            <ChevronDown
              className={cn('size-4 text-muted-foreground transition-transform', open && 'rotate-180')}
            />
          </span>
        </span>
        <StackedBar title={group.name} rows={group.rows} max={highest} className="mt-2 h-4" labelled />
      </button>
      {open ? (
        <ul id={detailId} className="mt-2 space-y-4 rounded-md border px-4 py-3">
          {group.rows.map((row) => (
            <li key={row.id}>
              <div className="flex items-baseline gap-3 text-sm">
                <span className="min-w-0 flex-1">
                  {row.name}
                  {row.note ? <span className="ml-2 text-xs text-muted-foreground">{row.note}</span> : null}
                </span>
                <span className="font-medium tabular-nums">
                  <AnimatedMoney value={row.part.amount} />
                </span>
                <span className="w-12 text-right text-xs text-muted-foreground tabular-nums">
                  {percent(Number(row.part.amount), total)}
                </span>
              </div>
              <StackedBar title={row.name} rows={[row]} max={total} className="mt-1.5 h-2.5" />
              <Sources row={row} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function ContributionBars({ data }: { data: Contribution }) {
  const [open, setOpen] = useState<string | null>(null);
  const total = Number(data.total);
  const branches = branchGroups(data.branches);
  const other = otherGroup(data.branches);
  const highest = Math.max(0, other?.amount ?? 0, ...branches.map((group) => group.amount));
  if (!data.branches.length)
    return <p className="py-12 text-center text-sm text-muted-foreground">No revenue in this period.</p>;
  const row = (group: Group) => (
    <GroupRow
      group={group}
      highest={highest}
      total={total}
      open={open === group.id}
      onToggle={() => setOpen(open === group.id ? null : group.id)}
    />
  );
  return (
    <>
      <ul className="space-y-5">
        {branches.map((group) => (
          <li key={group.id}>{row(group)}</li>
        ))}
      </ul>
      {other ? (
        <div className="border-t pt-5">
          <p className="mb-3 text-xs text-muted-foreground">
            Not part of any branch: sales without a doctor, and doctors without appointment pay.
          </p>
          {row(other)}
        </div>
      ) : null}
    </>
  );
}

function Amount({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">
        <AnimatedMoney value={value} />
      </div>
      {note ? <div className="mt-1 text-xs text-muted-foreground tabular-nums">{note}</div> : null}
    </div>
  );
}

function RevenueTotal({ data, appointments }: { data: Contribution; appointments?: number }) {
  const parts = data.branches.flatMap((share) => share.parts);
  const office = sumParts(parts, 'officeSales');
  const online = sumParts(parts, 'onlineSales');
  const sign = 'mt-5 text-2xl text-muted-foreground';
  return (
    <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
      <Amount
        label="Sales"
        value={office + online}
        note={`Office ${formatMoney(office)} + Online ${formatMoney(online)}`}
      />
      <span className={sign}>+</span>
      <Amount
        label="Appointments"
        value={sumParts(parts, 'appointmentPay')}
        note={
          appointments === undefined
            ? undefined
            : `${formatCount(appointments)} ${appointments === 1 ? 'appointment' : 'appointments'}`
        }
      />
      <span className={sign}>=</span>
      <Amount label="Total revenue" value={data.total} />
    </div>
  );
}

function withAppointments({ contribution, doctorsByBranch = [] }: DashboardData): Contribution | undefined {
  if (!contribution) return undefined;
  const counts = new Map(
    doctorsByBranch.flatMap(({ branch, doctors }) =>
      doctors.map((doctor) => [`${branch}-${doctor.doctorId}`, doctor.appointments]),
    ),
  );
  return {
    ...contribution,
    branches: contribution.branches.map((share) => ({
      ...share,
      parts: share.parts.map((part) => ({
        ...part,
        appointments: part.appointments ?? counts.get(`${share.branch}-${part.doctorId}`) ?? 0,
      })),
    })),
  };
}

export function RevenueContribution({
  year,
  period,
  overview,
}: {
  year: number;
  period: DashboardPeriod;
  overview: DashboardData;
}) {
  const section = useSectionPeriod(overview, period);
  const query = useDashboard(year, section.period);
  const contribution = query.data && withAppointments(query.data);
  const refreshing = query.isFetching && !query.currentData;
  const label = section.label;

  return (
    <section className="rounded-xl border bg-card shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold">Revenue contribution</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{label}. Open a branch to see its doctors.</p>
        </div>
        <SectionPeriodFilter overview={overview} picked={section.picked} onChange={section.setPicked} />
      </header>
      <AnimateInView className={cn('space-y-5 p-5 transition-opacity', refreshing && 'opacity-70')}>
        {contribution ? (
          <>
            <RevenueTotal data={contribution} appointments={query.data?.appointments?.month.count} />
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {Object.values(KINDS).map(({ label: name, color }) => (
                <span key={name} className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-xs" style={{ background: color }} />
                  {name}
                </span>
              ))}
            </div>
            <ContributionBars data={contribution} />
          </>
        ) : query.error ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <Skeleton className="h-80 w-full rounded-lg" />
        )}
      </AnimateInView>
    </section>
  );
}

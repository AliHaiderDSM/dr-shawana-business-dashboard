import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { ErrorState } from '@/components/shared/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { formatCompactMoney, formatCount, formatDate, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDashboard, type DashboardData, type DashboardPeriod } from '@redux/features/home';
import { isCustomPeriod, monthPeriod, periodLabel } from './constants';
import { MonthFilter } from './month-filter';

type Contribution = NonNullable<DashboardData['contribution']>;
type BranchShare = Contribution['branches'][number];
type Part = BranchShare['parts'][number];
type View = 'revenue' | 'percentage';

type Kind = 'appointments' | 'office' | 'online';
type MoneyKey = 'amount' | 'appointmentPay' | 'officeSales' | 'onlineSales';

interface Row {
  id: string;
  name: string;
  note?: string;
  part: Part;
}

interface Group {
  id: string;
  name: string;
  amount: number;
  rows: Row[];
}

const OTHER = 'other';
const VIEWS: Record<View, string> = { revenue: 'Revenue', percentage: 'Percentage' };
const KINDS: Record<Kind, { label: string; color: string; amountKey: MoneyKey }> = {
  appointments: { label: 'Appointments', color: 'var(--chart-2)', amountKey: 'appointmentPay' },
  office: { label: 'Office sales', color: 'var(--chart-1)', amountKey: 'officeSales' },
  online: { label: 'Online sales', color: 'var(--chart-4)', amountKey: 'onlineSales' },
};

const percent = (value: number, total: number, digits = 1) =>
  total > 0 ? `${((value / total) * 100).toFixed(digits)}%` : '—';

const sum = (parts: Part[], key: MoneyKey) => parts.reduce((total, part) => total + Number(part[key]), 0);

const belongsToBranch = (part: Part) => part.doctorId !== null && Number(part.appointmentPay) !== 0;

const segmentsOf = (parts: Part[]) =>
  (Object.keys(KINDS) as Kind[])
    .map((kind) => ({ kind, value: sum(parts, KINDS[kind].amountKey) }))
    .filter(({ value }) => value !== 0);

const groupOf = (id: string, name: string, rows: Row[]): Group => ({
  id,
  name,
  amount: sum(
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
        amount: String(sum(unassigned, 'amount')),
        appointmentPay: String(sum(unassigned, 'appointmentPay')),
        officeSales: String(sum(unassigned, 'officeSales')),
        onlineSales: String(sum(unassigned, 'onlineSales')),
        appointments: 0,
      },
    });
  return rows.length ? groupOf(OTHER, 'Other', rows) : null;
}

function SegmentLabel({ label }: { label: string }) {
  return (
    <>
      <span className="hidden @min-[3.5rem]:inline">{label}</span>
      <span className="hidden @min-[2.75rem]:inline @min-[3.5rem]:hidden">{label.replace(/^\D+/, '')}</span>
    </>
  );
}

const sourcesOf = (part: Part) =>
  segmentsOf([part])
    .map(({ kind, value }) => `${KINDS[kind].label} ${formatMoney(value)}`)
    .join(' · ');

const countOf = ({ appointments }: Part) =>
  `${formatCount(appointments)} ${appointments === 1 ? 'appointment' : 'appointments'}`;

function GroupRow({
  group,
  highest,
  total,
  view,
  open,
  onToggle,
}: {
  group: Group;
  highest: number;
  total: number;
  view: View;
  open: boolean;
  onToggle: () => void;
}) {
  const { amount } = group;
  const segments = segmentsOf(group.rows.map((row) => row.part));
  const detailId = `contribution-${group.id}`;
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={detailId}
        onClick={onToggle}
        className="group block w-full rounded-md text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span className="flex items-center justify-between gap-3 text-sm font-semibold">
          <span className="truncate">{group.name}</span>
          <span className="flex items-center gap-2 tabular-nums">
            {view === 'revenue' ? formatMoney(amount) : percent(amount, total)}
            <ChevronDown
              className={cn('size-4 text-muted-foreground transition-transform', open && 'rotate-180')}
            />
          </span>
        </span>
        <span className="mt-2 flex h-8 gap-0.5 overflow-hidden rounded-md bg-muted transition-opacity group-hover:opacity-90">
          {segments.map(({ kind, value }) => {
            const { label, color } = KINDS[kind];
            const width = highest > 0 ? Math.max(0, (value / highest) * 100) : 0;
            return width > 0 ? (
              <span
                key={kind}
                title={`${label}: ${formatMoney(value)}`}
                className="@container flex min-w-0.5 items-center justify-center overflow-hidden text-[11px] font-semibold whitespace-nowrap text-primary-foreground tabular-nums"
                style={{ width: `${width}%`, background: color }}
              >
                <SegmentLabel
                  label={view === 'revenue' ? formatCompactMoney(value) : percent(value, total)}
                />
              </span>
            ) : null;
          })}
        </span>
      </button>
      {open ? (
        <ul id={detailId} className="mt-2 space-y-4 rounded-md border px-4 py-3">
          {group.rows.map(({ id, name, note, part }) => (
            <li key={id}>
              <div className="flex items-baseline gap-3 text-sm">
                <span className="min-w-0 flex-1">
                  {name}
                  {part.appointments > 0 ? (
                    <span className="ml-2 text-xs text-muted-foreground tabular-nums">{countOf(part)}</span>
                  ) : null}
                  {note ? <span className="ml-2 text-xs text-muted-foreground">{note}</span> : null}
                </span>
                <span className="font-medium tabular-nums">{formatMoney(part.amount)}</span>
                <span className="w-12 text-right text-xs text-muted-foreground tabular-nums">
                  {percent(Number(part.amount), total)}
                </span>
              </div>
              <div className="mt-1.5 flex h-3 overflow-hidden rounded-sm bg-muted">
                {segmentsOf([part]).map(({ kind, value }) => (
                  <div
                    key={kind}
                    title={`${KINDS[kind].label}: ${formatMoney(value)}`}
                    style={{
                      width: total > 0 ? `${Math.max(0, (value / total) * 100)}%` : 0,
                      minWidth: value > 0 ? 3 : 0,
                      background: KINDS[kind].color,
                    }}
                  />
                ))}
              </div>
              <div className="mt-1 text-xs text-muted-foreground tabular-nums">{sourcesOf(part)}</div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function ContributionBars({ data, view }: { data: Contribution; view: View }) {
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
      view={view}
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

export function RevenueContribution({
  year,
  period,
  overview,
}: {
  year: number;
  period: DashboardPeriod;
  overview: DashboardData;
}) {
  const [view, setView] = useState<View>('revenue');
  const [picked, setPicked] = useState<string | null>(null);
  const query = useDashboard(year, picked ? monthPeriod(picked, overview.date) : period);
  const contribution = query.currentData?.contribution;
  const label = picked ? formatDate(`${picked}-01`, 'MMMM yyyy') : periodLabel(overview);

  return (
    <section className="rounded-xl border bg-card shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold">Revenue contribution</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{label}. Open a branch to see its doctors.</p>
        </div>
        <MonthFilter
          month={picked ?? (isCustomPeriod(overview) ? '' : overview.month)}
          picked={picked !== null}
          current={overview.month}
          onChange={setPicked}
        />
      </header>
      <div className="space-y-5 p-5">
        {contribution ? (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="text-xs text-muted-foreground">Total revenue</div>
                <div className="mt-1 text-2xl font-semibold tabular-nums">
                  {formatMoney(contribution.total)}
                </div>
              </div>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                value={view}
                onValueChange={(value) => value && setView(value as View)}
                aria-label="Show contribution as"
              >
                {(Object.keys(VIEWS) as View[]).map((key) => (
                  <ToggleGroupItem
                    key={key}
                    value={key}
                    className="px-4 text-xs data-[state=on]:border-primary data-[state=on]:bg-primary-soft data-[state=on]:text-primary-soft-foreground"
                  >
                    {VIEWS[key]}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {Object.values(KINDS).map(({ label: name, color }) => (
                <span key={name} className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-xs" style={{ background: color }} />
                  {name}
                </span>
              ))}
            </div>
            <ContributionBars data={contribution} view={view} />
          </>
        ) : query.error ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <Skeleton className="h-80 w-full rounded-lg" />
        )}
      </div>
    </section>
  );
}

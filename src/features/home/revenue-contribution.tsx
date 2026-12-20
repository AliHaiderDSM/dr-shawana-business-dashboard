import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { ErrorState } from '@/components/shared/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { formatCompactMoney, formatDate, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDashboard, type DashboardData, type DashboardPeriod } from '@redux/features/home';
import { isCustomPeriod, monthPeriod, periodLabel } from './constants';
import { MonthFilter } from './month-filter';

type Contribution = NonNullable<DashboardData['contribution']>;
type BranchShare = Contribution['branches'][number];
type Part = BranchShare['parts'][number];
type View = 'revenue' | 'percentage';

type Kind = 'appointments' | 'online' | 'office' | 'other';

interface Segment {
  kind: Kind;
  value: number;
}

const VIEWS: Record<View, string> = { revenue: 'Revenue', percentage: 'Percentage' };
const KINDS: Record<Kind, { label: string; color: string; text: string }> = {
  appointments: { label: 'Appointments', color: 'var(--chart-2)', text: 'text-primary-foreground' },
  online: { label: 'Online sales', color: 'var(--chart-4)', text: 'text-primary-foreground' },
  office: { label: 'Office sales', color: 'var(--chart-1)', text: 'text-primary-foreground' },
  other: {
    label: 'Other',
    color: 'color-mix(in oklab, var(--muted-foreground) 55%, var(--card))',
    text: 'text-foreground',
  },
};

const percent = (value: number, total: number, digits = 1) =>
  total > 0 ? `${((value / total) * 100).toFixed(digits)}%` : '—';

const sum = (parts: Part[], key: 'amount' | 'appointmentPay' | 'onlineSales' | 'officeSales') =>
  parts.reduce((total, part) => total + Number(part[key]), 0);

const hasOwnRow = (part: Part) => part.doctorId !== null && Number(part.appointmentPay) !== 0;

function segmentsOf(parts: Part[]): Segment[] {
  const listed = parts.filter(hasOwnRow);
  const others = parts.filter((part) => !hasOwnRow(part));
  const segments: Segment[] = [
    { kind: 'appointments', value: sum(listed, 'appointmentPay') },
    { kind: 'online', value: sum(listed, 'onlineSales') },
    { kind: 'office', value: sum(listed, 'officeSales') },
    { kind: 'other', value: sum(others, 'amount') },
  ];
  return segments.filter((segment) => segment.value !== 0);
}

function rowsOf(parts: Part[]) {
  const others = parts.filter((part) => !hasOwnRow(part));
  const rows = parts
    .filter(hasOwnRow)
    .map((part) => ({ id: part.doctorId, name: part.doctor, parts: [part] }));
  return others.length ? [...rows, { id: 'other', name: KINDS.other.label, parts: others }] : rows;
}

function SegmentLabel({ label }: { label: string }) {
  return (
    <>
      <span className="hidden @min-[3.5rem]:inline">{label}</span>
      <span className="hidden @min-[2.75rem]:inline @min-[3.5rem]:hidden">{label.replace(/^\D+/, '')}</span>
    </>
  );
}

function sourcesOf(parts: Part[]) {
  return [
    { label: 'Appointments', value: sum(parts, 'appointmentPay') },
    { label: 'Online sales', value: sum(parts, 'onlineSales') },
    { label: 'Office sales', value: sum(parts, 'officeSales') },
  ]
    .filter(({ value }) => value !== 0)
    .map(({ label, value }) => `${label} ${formatMoney(value)}`)
    .join(' · ');
}

const namesOf = (parts: Part[]) =>
  parts.map((part) => `${part.doctor ?? 'No doctor'} ${formatMoney(part.amount)}`).join(' · ');

function BranchRow({
  share,
  highest,
  total,
  view,
  open,
  onToggle,
}: {
  share: BranchShare;
  highest: number;
  total: number;
  view: View;
  open: boolean;
  onToggle: () => void;
}) {
  const amount = Number(share.amount);
  const segments = segmentsOf(share.parts);
  const detailId = `contribution-${share.branch}`;
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={detailId}
        onClick={onToggle}
        className="group block w-full rounded-md text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span className="flex items-center justify-between gap-3 text-sm font-semibold">
          <span className="truncate">{share.name}</span>
          <span className="flex items-center gap-2 tabular-nums">
            {view === 'revenue' ? formatMoney(amount) : percent(amount, total)}
            <ChevronDown
              className={cn('size-4 text-muted-foreground transition-transform', open && 'rotate-180')}
            />
          </span>
        </span>
        <span className="mt-2 flex h-8 gap-0.5 overflow-hidden rounded-md bg-muted transition-opacity group-hover:opacity-90">
          {segments.map(({ kind, value }) => {
            const { label, color, text } = KINDS[kind];
            const width = highest > 0 ? Math.max(0, (value / highest) * 100) : 0;
            return width > 0 ? (
              <span
                key={kind}
                title={`${label}: ${formatMoney(value)}`}
                className={cn(
                  '@container flex min-w-0.5 items-center justify-center overflow-hidden text-[11px] font-semibold whitespace-nowrap tabular-nums',
                  text,
                )}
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
          {rowsOf(share.parts).map(({ id, name, parts }) => (
            <li key={id}>
              <div className="flex items-baseline gap-3 text-sm">
                <span className="min-w-0 flex-1 truncate">{name}</span>
                <span className="font-medium tabular-nums">{formatMoney(sum(parts, 'amount'))}</span>
                <span className="w-12 text-right text-xs text-muted-foreground tabular-nums">
                  {percent(sum(parts, 'amount'), total)}
                </span>
              </div>
              <div className="mt-1.5 flex h-3 overflow-hidden rounded-sm bg-muted">
                {segmentsOf(parts).map(({ kind, value }) => (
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
              <div className="mt-1 text-xs text-muted-foreground tabular-nums">{sourcesOf(parts)}</div>
              {id === 'other' ? (
                <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">{namesOf(parts)}</div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function ContributionBars({ data, view }: { data: Contribution; view: View }) {
  const [toggled, setToggled] = useState<string | null>();
  const open = toggled === undefined ? data.branches[0]?.branch : toggled;
  const total = Number(data.total);
  const highest = Math.max(0, ...data.branches.map((b) => Number(b.amount)));
  if (!data.branches.length)
    return <p className="py-12 text-center text-sm text-muted-foreground">No revenue in this period.</p>;
  return (
    <ul className="space-y-5">
      {data.branches.map((share) => (
        <BranchRow
          key={share.branch}
          share={share}
          highest={highest}
          total={total}
          view={view}
          open={open === share.branch}
          onToggle={() => setToggled(open === share.branch ? null : share.branch)}
        />
      ))}
    </ul>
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
          <p className="mt-0.5 text-xs text-muted-foreground">
            {label}. Open a branch to see its doctors. Doctors without appointment pay are in Other.
          </p>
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

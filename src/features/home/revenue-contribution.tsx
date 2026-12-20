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

interface Segment {
  id: string;
  name: string;
  value: number;
  color: string;
  text: string;
  sources: string;
  people: { id: string; name: string; value: number }[];
}

const VIEWS: Record<View, string> = { revenue: 'Revenue', percentage: 'Percentage' };
const SHADES = [100, 68, 45, 30, 20];
const ONLINE_COLOR = 'var(--chart-4)';
const OTHER_COLOR = 'color-mix(in oklab, var(--muted-foreground) 55%, var(--card))';

const percent = (value: number, total: number, digits = 1) =>
  total > 0 ? `${((value / total) * 100).toFixed(digits)}%` : '—';

const inClinic = (part: Part) => Number(part.amount) - Number(part.onlineSales);

function peopleOf(parts: Part[], valueOf: (part: Part) => number) {
  return parts
    .map((part) => ({
      id: part.doctorId ?? 'none',
      name: part.doctor ?? 'No doctor',
      value: valueOf(part),
    }))
    .filter((person) => person.value !== 0)
    .sort((a, b) => b.value - a.value);
}

function groupOf(id: string, name: string, color: string, text: string, people: Segment['people']): Segment {
  return {
    id,
    name,
    color,
    text,
    people,
    value: people.reduce((sum, person) => sum + person.value, 0),
    sources: '',
  };
}

function segmentsOf(parts: Part[]): Segment[] {
  const seesPatients = (part: Part) => part.doctorId !== null && Number(part.appointmentPay) > 0;
  const doctors = parts.filter(seesPatients).sort((a, b) => inClinic(b) - inClinic(a));
  const rest = parts.filter((part) => !seesPatients(part));
  return [
    ...doctors.map((part, i) => ({
      id: part.doctorId ?? '',
      name: part.doctor ?? '',
      value: inClinic(part),
      color: `color-mix(in oklab, var(--primary) ${SHADES[i] ?? SHADES.at(-1)}%, var(--card))`,
      text: i === 0 ? 'text-primary-foreground' : 'text-foreground',
      sources: sourcesOf(part),
      people: [],
    })),
    groupOf(
      'online',
      'Online sales',
      ONLINE_COLOR,
      'text-primary-foreground',
      peopleOf(parts, (part) => Number(part.onlineSales)),
    ),
    groupOf('other', 'Other office sales', OTHER_COLOR, 'text-foreground', peopleOf(rest, inClinic)),
  ].filter((segment) => segment.value !== 0);
}

function SegmentLabel({ label }: { label: string }) {
  return (
    <>
      <span className="hidden @min-[3.5rem]:inline">{label}</span>
      <span className="hidden @min-[2.75rem]:inline @min-[3.5rem]:hidden">{label.replace(/^\D+/, '')}</span>
    </>
  );
}

function sourcesOf(part: Part) {
  return [
    ['Appointments', part.appointmentPay],
    ['Office sales', part.officeSales],
  ]
    .filter(([, value]) => Number(value) !== 0)
    .map(([label, value]) => `${label} ${formatMoney(value)}`)
    .join(' · ');
}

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
          {segments.map(({ id, name, value, color, text }) => {
            const width = highest > 0 ? Math.max(0, (value / highest) * 100) : 0;
            return width > 0 ? (
              <span
                key={id}
                title={`${name}: ${formatMoney(value)}`}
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
          {segments.map(({ id, name, value, color, sources, people }) => (
            <li key={id}>
              <div className="flex items-baseline gap-3 text-sm">
                <span className="min-w-0 flex-1 truncate">{name}</span>
                <span className="font-medium tabular-nums">{formatMoney(value)}</span>
                <span className="w-12 text-right text-xs text-muted-foreground tabular-nums">
                  {percent(value, total)}
                </span>
              </div>
              <div className="mt-1.5 h-3 overflow-hidden rounded-sm bg-muted">
                <div
                  className="h-full rounded-r-sm"
                  style={{
                    width: total > 0 ? `${Math.max(0, (value / total) * 100)}%` : 0,
                    minWidth: value > 0 ? 3 : 0,
                    background: color,
                  }}
                />
              </div>
              {sources ? (
                <div className="mt-1 text-xs text-muted-foreground tabular-nums">{sources}</div>
              ) : null}
              {people.length ? (
                <ul className="mt-2 space-y-1 border-l-2 pl-3 text-xs text-muted-foreground">
                  {people.map((person) => (
                    <li key={person.id} className="flex gap-3 tabular-nums">
                      <span className="min-w-0 flex-1 truncate">{person.name}</span>
                      <span>{formatMoney(person.value)}</span>
                      <span className="w-12 text-right">{percent(person.value, total)}</span>
                    </li>
                  ))}
                </ul>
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
            {label}, by branch and doctor. Online sales count in the branch of the doctor.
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

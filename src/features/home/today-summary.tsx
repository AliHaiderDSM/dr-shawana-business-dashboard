import { CalendarDays, ShoppingBag, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCount, formatDate, formatMoney, isoDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDailyRevenue, useDashboard, type DashboardData } from '@redux/features/home';

type BranchTotals = NonNullable<DashboardData['byBranch']>[number];

const plural = (count: number, one: string, many: string) =>
  `${formatCount(count)} ${count === 1 ? one : many}`;

const receivedBy = (branch: BranchTotals) => Number(branch.salesMonth) + Number(branch.appointmentsMonth);

function dayBefore(day: string) {
  const [year, month, date] = day.split('-').map(Number);
  return isoDate(new Date(year!, month! - 1, date! - 1));
}

function useReceivedOn(day: string) {
  const { data } = useDailyRevenue(day.slice(0, 7));
  if (!data) return null;
  const index = Number(day.slice(8, 10)) - 1;
  return Number(data.salesAmount?.[index] ?? 0) + Number(data.appointmentAmount?.[index] ?? 0);
}

function Source({
  icon: Icon,
  tone,
  label,
  amount,
  children,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  amount: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 bg-card px-5 py-4">
      <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', tone)}>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <div className="text-xs font-medium text-muted-foreground">{label}</div>
        <div className="mt-0.5 text-xl font-semibold tracking-tight tabular-nums">
          {formatMoney(amount ?? 0)}
        </div>
        <div className="mt-1 text-xs text-muted-foreground tabular-nums">{children}</div>
      </div>
    </div>
  );
}

function BranchToday({ branch }: { branch: BranchTotals }) {
  const total = receivedBy(branch);
  return (
    <div className="-mt-px -ml-px border-t border-l px-5 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="truncate text-xs font-medium" title={branch.name}>
          {branch.name}
        </span>
        <span
          className={cn(
            'shrink-0 text-sm tabular-nums',
            total === 0 ? 'text-muted-foreground' : 'font-semibold',
          )}
        >
          {formatMoney(total)}
        </span>
      </div>
      <dl className="mt-1.5 space-y-0.5 text-xs text-muted-foreground tabular-nums">
        <div className="flex justify-between gap-3">
          <dt>Sales</dt>
          <dd>{formatMoney(branch.salesMonth)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Appointments ({formatCount(branch.appointments)})</dt>
          <dd>{formatMoney(branch.appointmentsMonth)}</dd>
        </div>
      </dl>
    </div>
  );
}

export function TodaySummary({ data, year }: { data: DashboardData; year: number }) {
  const { currentData: day, isFetching } = useDashboard(year, { from: data.date, to: data.date });
  const yesterday = useReceivedOn(dayBefore(data.date));
  const sales = data.sales?.today;
  const appointments = data.appointments?.today;
  const total = Number(sales?.revenue ?? 0) + Number(appointments?.amount ?? 0);
  const branches = [...(day?.byBranch ?? [])].sort((a, b) => receivedBy(b) - receivedBy(a));
  const allBranches = data.scope === 'all_branches';

  return (
    <section className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <div className="grid gap-px bg-border md:grid-cols-3">
        <div className="bg-primary-soft px-5 py-4 text-primary-soft-foreground">
          <h2 className="text-xs font-medium">Received today · {formatDate(data.date, 'EEE, dd MMM')}</h2>
          <div className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{formatMoney(total)}</div>
          <div className="mt-1 text-xs tabular-nums opacity-80">
            {yesterday === null
              ? 'Sales and appointment payments'
              : `Yesterday, full day: ${formatMoney(yesterday)}`}
          </div>
        </div>
        <Source
          icon={ShoppingBag}
          tone="bg-info-soft text-info-soft-foreground"
          label="Sales today"
          amount={sales?.revenue}
        >
          {plural(sales?.bills ?? 0, 'bill', 'bills')}
          {day?.onlineSales ? ` · online ${formatMoney(day.onlineSales.amount)}` : ''}
        </Source>
        <Source
          icon={CalendarDays}
          tone="bg-success-soft text-success-soft-foreground"
          label="Appointment payments today"
          amount={appointments?.amount}
        >
          {plural(appointments?.count ?? 0, 'appointment', 'appointments')} today
        </Source>
      </div>
      {allBranches && !day && isFetching ? (
        <div className="border-t p-5">
          <Skeleton className="h-14 w-full" />
        </div>
      ) : allBranches && branches.length ? (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(13rem,1fr))] overflow-hidden border-t">
          {branches.map((branch) => (
            <BranchToday key={branch.branch} branch={branch} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

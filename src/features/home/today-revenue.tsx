import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { formatCount, formatDate, formatMoney, isoDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDailyRevenue, useDashboard, type DashboardData } from '@redux/features/home';

interface TodayRow {
  key: string;
  name: string;
  sales: number;
  payments: number;
  appointments?: number;
}

const SALES_BAR = 'bg-chart-1';
const APPOINTMENT_BAR = 'bg-chart-2';

const receivedBy = (row: TodayRow) => row.sales + row.payments;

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

function LegendAmount({ bar, label, amount }: { bar: string; label: string; amount: number }) {
  return (
    <div className="flex items-center justify-between gap-3 text-xs">
      <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
        <span className={cn('size-2.5 shrink-0 rounded-xs', bar)} />
        <span className="truncate">{label}</span>
      </span>
      <span className="font-medium tabular-nums">{formatMoney(amount)}</span>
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

function TodayBar({ row, max }: { row: TodayRow; max: number }) {
  const total = receivedBy(row);
  const width = (value: number) => `${max > 0 ? Math.max(0, (value / max) * 100) : 0}%`;
  return (
    <Tooltip delayDuration={0} disableHoverableContent>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="-mx-2 block w-[calc(100%+1rem)] cursor-default rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <span className="flex items-baseline justify-between gap-3 text-xs">
            <span className="truncate font-medium">{row.name}</span>
            <span
              className={cn('shrink-0 tabular-nums', total === 0 ? 'text-muted-foreground' : 'font-semibold')}
            >
              {formatMoney(total)}
            </span>
          </span>
          <span className="mt-1.5 flex h-2.5 gap-0.5 overflow-hidden rounded-sm bg-muted">
            {row.sales > 0 ? (
              <span className={cn('block h-full min-w-0.5', SALES_BAR)} style={{ width: width(row.sales) }} />
            ) : null}
            {row.payments > 0 ? (
              <span
                className={cn('block h-full min-w-0.5', APPOINTMENT_BAR)}
                style={{ width: width(row.payments) }}
              />
            ) : null}
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent
        side="top"
        sideOffset={4}
        className="pointer-events-none min-w-52 space-y-1 py-2 data-[state=closed]:animate-none"
      >
        <div className="font-semibold">{row.name}, today</div>
        <Fact label="Sales" value={formatMoney(row.sales)} />
        <Fact label="Appointment payments" value={formatMoney(row.payments)} />
        {row.appointments === undefined ? null : (
          <Fact label="Appointments" value={formatCount(row.appointments)} />
        )}
      </TooltipContent>
    </Tooltip>
  );
}

export function TodayRevenue({ data, year }: { data: DashboardData; year: number }) {
  const { currentData: day, isFetching } = useDashboard(year, { from: data.date, to: data.date });
  const yesterday = useReceivedOn(dayBefore(data.date));
  const sales = Number(data.sales?.today.revenue ?? 0);
  const payments = Number(data.appointments?.today.amount ?? 0);
  const allBranches = data.scope === 'all_branches';
  const rows = (day?.byBranch ?? [])
    .map((b): TodayRow => ({
      key: b.branch,
      name: b.name,
      sales: Number(b.salesMonth),
      payments: Number(b.appointmentsMonth),
      appointments: b.appointments,
    }))
    .sort((a, b) => receivedBy(b) - receivedBy(a));
  const shown = allBranches
    ? rows
    : [
        { key: 'sales', name: 'Sales', sales, payments: 0 },
        { key: 'appointments', name: 'Appointments', sales: 0, payments },
      ];
  const max = Math.max(0, ...shown.map(receivedBy));

  return (
    <section className="flex flex-col rounded-xl border bg-card shadow-xs">
      <header className="border-b px-5 py-4">
        <h2 className="text-sm font-semibold">Received today</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(data.date, 'EEEE, dd MMM')}</p>
      </header>
      <div className="flex flex-1 flex-col p-5">
        <div className="text-3xl font-semibold tracking-tight tabular-nums">
          {formatMoney(sales + payments)}
        </div>
        <p className="mt-1 text-xs text-muted-foreground tabular-nums">
          {yesterday === null
            ? 'Sales and appointment payments'
            : `Yesterday, full day: ${formatMoney(yesterday)}`}
        </p>
        <div className="mt-4 space-y-1.5">
          <LegendAmount bar={SALES_BAR} label="Sales" amount={sales} />
          <LegendAmount bar={APPOINTMENT_BAR} label="Appointments" amount={payments} />
        </div>
        <div className="mt-4 space-y-1 border-t pt-3">
          {allBranches && !day && isFetching ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            shown.map((row) => <TodayBar key={row.key} row={row} max={max} />)
          )}
        </div>
      </div>
    </section>
  );
}

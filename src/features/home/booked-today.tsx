import { useState } from 'react';
import { ErrorState } from '@/components/shared/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { formatCount, formatDate, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useBookedToday, type BookedTodayData } from '@redux/features/home';
import { DateStepper } from './date-stepper';

interface TodayRow {
  key: string;
  name: string;
  sales: number;
  payments: number;
  facts: { label: string; value: string }[];
}

const SALES_BAR = 'bg-revenue-office';
const APPOINTMENT_BAR = 'bg-revenue-appointments';

const receivedBy = (row: TodayRow) => row.sales + row.payments;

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

function TodayBar({ row, max, day }: { row: TodayRow; max: number; day: string }) {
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
          <span className="mt-1.5 flex h-2.5 gap-0.5 overflow-hidden rounded-sm bg-bar-track">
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
        <div className="font-semibold">
          {row.name}, booked {day}
        </div>
        {row.facts.map((fact) => (
          <Fact key={fact.label} {...fact} />
        ))}
      </TooltipContent>
    </Tooltip>
  );
}

function BookedFigures({
  data,
  allBranches,
  past,
}: {
  data: BookedTodayData;
  allBranches: boolean;
  past: boolean;
}) {
  const sales = Number(data.salesAmount);
  const payments = Number(data.appointmentsAmount);
  const branches = data.branches.map((b) => {
    const saleFacts = [
      { label: 'Sales', value: formatCount(b.salesCount) },
      { label: 'Received on sales', value: formatMoney(b.salesAmount) },
    ];
    const appointmentFacts = [
      { label: 'Appointments', value: formatCount(b.appointmentsCount) },
      { label: 'Received on appointments', value: formatMoney(b.appointmentsAmount) },
    ];
    return { ...b, saleFacts, appointmentFacts };
  });
  const rows: TodayRow[] = allBranches
    ? branches
        .map((b) => ({
          key: b.branch,
          name: b.name,
          sales: Number(b.salesAmount),
          payments: Number(b.appointmentsAmount),
          facts: [...b.saleFacts, ...b.appointmentFacts],
        }))
        .sort((a, b) => receivedBy(b) - receivedBy(a))
    : branches.flatMap((b) => [
        { key: 'sales', name: 'Sales', sales, payments: 0, facts: b.saleFacts },
        { key: 'appointments', name: 'Appointments', sales: 0, payments, facts: b.appointmentFacts },
      ]);
  const max = Math.max(0, ...rows.map(receivedBy));

  return (
    <>
      <div className="text-3xl font-semibold tracking-tight tabular-nums">
        {formatMoney(sales + payments)}
      </div>
      <p className="mt-1 text-xs text-muted-foreground tabular-nums">
        {past ? 'The day before' : 'Yesterday, full day'}: {formatMoney(data.yesterdayAmount)}
      </p>
      <div className="mt-4 space-y-1.5">
        <LegendAmount bar={SALES_BAR} label="Sales" amount={sales} />
        <LegendAmount bar={APPOINTMENT_BAR} label="Appointments" amount={payments} />
      </div>
      <div className="mt-4 space-y-1 border-t pt-3">
        {rows.map((row) => (
          <TodayBar
            key={row.key}
            row={row}
            max={max}
            day={past ? `on ${formatDate(data.date, 'dd MMM yyyy')}` : 'today'}
          />
        ))}
      </div>
    </>
  );
}

export function BookedToday({ allBranches }: { allBranches: boolean }) {
  const [date, setDate] = useState<string | null>(null);
  const { currentData, error, refetch } = useBookedToday(date);
  return (
    <section className="flex flex-col rounded-xl border bg-card shadow-xs">
      <header className="border-b px-5 py-4">
        <h2 className="text-sm font-semibold">
          {date ? `Booked on ${formatDate(date, 'dd MMM yyyy')}` : 'Booked today'}
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {currentData
            ? `Entered on ${formatDate(currentData.date, 'EEE, dd MMM')}, for any date`
            : 'Loading'}
        </p>
      </header>
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-4">
          <DateStepper unit="day" date={date} onChange={setDate} />
        </div>
        {currentData ? (
          <BookedFigures data={currentData} allBranches={allBranches} past={date !== null} />
        ) : error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : (
          <Skeleton className="h-56 w-full" />
        )}
      </div>
    </section>
  );
}

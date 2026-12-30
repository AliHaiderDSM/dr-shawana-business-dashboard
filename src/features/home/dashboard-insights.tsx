import { AlertTriangle, ArrowUpRight, PackageCheck, Truck } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { DateRangePicker } from '@/components/shared/date-range-picker';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useStockBalances } from '@redux/features/inventory';
import { formatCount, formatDate, formatQuantity, isoDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useTopProducts, type DashboardData, type TopProductsRange } from '@redux/features/home';
import { DateStepper, type StepUnit } from './date-stepper';

const RANGES: { value: TopProductsRange; label: string; unit: StepUnit }[] = [
  { value: 'today', label: 'Day', unit: 'day' },
  { value: 'month', label: 'Month', unit: 'month' },
  { value: 'year', label: 'Year', unit: 'year' },
];

function soldIn(unit: StepUnit, date: string | null, to: string | null = null) {
  if (unit === 'day' && date && to && to !== date)
    return `Units sold ${formatDate(date, 'dd MMM yyyy')} – ${formatDate(to, 'dd MMM yyyy')}`;
  if (!date || (date.slice(0, 4) === isoDate().slice(0, 4) && unit === 'year'))
    return unit === 'day' ? 'Units sold today' : `Units sold this ${unit}`;
  if (unit === 'day') return `Units sold on ${formatDate(date, 'EEE, dd MMM yyyy')}`;
  if (unit === 'year') return `Units sold in ${date.slice(0, 4)}`;
  return date.slice(0, 7) === isoDate().slice(0, 7)
    ? 'Units sold this month'
    : `Units sold in ${formatDate(date, 'MMMM yyyy')}`;
}

function Card({
  title,
  description,
  action,
  children,
  bodyClassName,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}) {
  return (
    <section className="flex flex-col rounded-xl border bg-card shadow-xs">
      <header className="flex items-start justify-between gap-3 border-b px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
        </div>
        {action}
      </header>
      <div className={cn('flex-1 p-5', bodyClassName)}>{children}</div>
    </section>
  );
}

export function TopProducts() {
  const [range, setRange] = useState<TopProductsRange>('month');
  const [date, setDate] = useState<string | null>(null);
  const [day, setDay] = useState<{ from?: string; to?: string }>({});
  const dayView = range === 'today';
  const top = useTopProducts(range, dayView ? (day.from ?? null) : date, dayView ? (day.to ?? null) : null);
  const totals = (top.currentData?.items ?? [])
    .map((p) => ({ name: p.product, qty: Number(p.qty) }))
    .filter((p) => p.qty > 0);
  const max = totals[0]?.qty ?? 0;
  const { unit } = RANGES.find((r) => r.value === range) ?? RANGES[1]!;
  return (
    <Card
      title="Top products"
      description={dayView ? soldIn(unit, day.from ?? null, day.to ?? null) : soldIn(unit, date)}
      bodyClassName="flex min-h-0 flex-col"
      action={
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={range}
          onValueChange={(value) => value && setRange(value as TopProductsRange)}
          aria-label="Top products period"
        >
          {RANGES.map((r) => (
            <ToggleGroupItem
              key={r.value}
              value={r.value}
              className="h-7 px-2.5 text-xs data-[state=on]:border-primary data-[state=on]:bg-primary-soft data-[state=on]:text-primary-soft-foreground"
            >
              {r.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      }
    >
      <div className="mb-4">
        {dayView ? (
          <DateRangePicker
            from={day.from}
            to={day.to}
            onChange={setDay}
            placeholder="Today"
            className="w-full [&>button:first-child]:flex-1"
          />
        ) : (
          <DateStepper unit={unit} date={date} onChange={setDate} />
        )}
      </div>
      {top.error && !top.currentData ? (
        <ErrorState error={top.error} onRetry={() => void top.refetch()} />
      ) : !top.currentData ? (
        <Skeleton className="h-40 w-full" />
      ) : totals.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {dayView && !day.from ? 'Nothing sold today yet.' : 'No products sold in this period.'}
        </p>
      ) : (
        <div className="relative min-h-72 flex-1">
          <ol className="absolute inset-0 scrollbar-thin space-y-3 overflow-y-auto pr-5">
            {totals.map((p, index) => (
              <li key={p.name} className="space-y-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate">
                    <span className="mr-2 text-muted-foreground tabular-nums">{index + 1}.</span>
                    {p.name}
                  </span>
                  <span className="font-medium tabular-nums">{formatQuantity(p.qty)}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-bar-track">
                  <div
                    className="h-full rounded-full bg-chart-1"
                    style={{ width: `${max ? (p.qty / max) * 100 : 0}%` }}
                  />
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Card>
  );
}

export function StockAlerts({ data }: { data: DashboardData }) {
  const low = useStockBalances({ lowStockOnly: 'true', pageSize: 6 });
  const rows = low.data?.data ?? [];
  return (
    <Card
      title="Low stock"
      description={`${formatCount(data.stock?.lowStockCount ?? 0)} products at or below their alert level`}
      action={
        <Button asChild variant="ghost" size="sm">
          <Link to="/stock?lowStockOnly=true">
            View all
            <ArrowUpRight />
          </Link>
        </Button>
      }
    >
      {low.isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : rows.length === 0 ? (
        <p className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
          <PackageCheck className="size-4 text-success" />
          Everything is above its alert level.
        </p>
      ) : (
        <ul className="divide-y">
          {rows.map((row) => (
            <li key={row.productId} className="flex items-center gap-3 py-2 text-sm">
              <AlertTriangle className="size-4 shrink-0 text-warning" />
              <Link to={`/stock/${row.productId}`} className="min-w-0 flex-1 truncate hover:underline">
                {row.name}
              </Link>
              <span className="font-medium tabular-nums">
                {formatQuantity(row.quantity)} {row.unit}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                / {formatQuantity(row.lowStockThreshold)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function PendingDeliveries({ count }: { count: number }) {
  return (
    <Card title="Pending deliveries" description="Online sales not yet delivered">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-info-soft text-info-soft-foreground">
            <Truck className="size-5" />
          </span>
          <span className="text-3xl font-semibold tabular-nums">{formatCount(count)}</span>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/sales?saleType=online&deliveryStatus=pending">
            Open
            <ArrowUpRight />
          </Link>
        </Button>
      </div>
    </Card>
  );
}

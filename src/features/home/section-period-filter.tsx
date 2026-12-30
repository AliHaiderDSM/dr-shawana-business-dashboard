import { useState } from 'react';
import { DateRangePicker } from '@/components/shared/date-range-picker';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { DashboardData, DashboardPeriod } from '@redux/features/home';
import { isCustomPeriod, monthPeriod, periodLabel } from './constants';
import { MonthFilter } from './month-filter';

export type SectionPick =
  { kind: 'month'; month: string } | { kind: 'range'; from: string; to: string } | null;

type Mode = 'month' | 'range';

const MODES: { value: Mode; label: string }[] = [
  { value: 'month', label: 'Month' },
  { value: 'range', label: 'Dates' },
];

function rangeLabel(from: string, to: string) {
  return from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;
}

export function useSectionPeriod(overview: DashboardData, period: DashboardPeriod) {
  const [picked, setPicked] = useState<SectionPick>(null);
  const chosen: DashboardPeriod =
    picked?.kind === 'month'
      ? monthPeriod(picked.month, overview.date)
      : picked?.kind === 'range'
        ? { from: picked.from, to: picked.to }
        : period;
  const label =
    picked?.kind === 'month'
      ? formatDate(`${picked.month}-01`, 'MMMM yyyy')
      : picked?.kind === 'range'
        ? rangeLabel(picked.from, picked.to)
        : periodLabel(overview);
  return { period: chosen, label, picked, setPicked };
}

export function SectionPeriodFilter({
  overview,
  picked,
  onChange,
}: {
  overview: DashboardData;
  picked: SectionPick;
  onChange: (pick: SectionPick) => void;
}) {
  const [mode, setMode] = useState<Mode>(picked?.kind ?? 'month');
  const today = overview.date;

  const chooseMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    onChange(next === 'range' ? { kind: 'range', from: today, to: today } : null);
  };

  const chooseRange = ({ from, to }: { from?: string; to?: string }) => {
    if (!from) return onChange(null);
    const start = from > today ? today : from;
    const end = !to || to < start ? start : to > today ? today : to;
    onChange({ kind: 'range', from: start, to: end });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex rounded-lg bg-muted p-0.5" role="group" aria-label="Filter by">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            aria-pressed={mode === m.value}
            onClick={() => chooseMode(m.value)}
            className={cn(
              'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
              mode === m.value
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {m.label}
          </button>
        ))}
      </div>
      {mode === 'month' ? (
        <MonthFilter
          month={picked?.kind === 'month' ? picked.month : isCustomPeriod(overview) ? '' : overview.month}
          picked={picked !== null}
          current={overview.month}
          onChange={(month) => onChange(month ? { kind: 'month', month } : null)}
        />
      ) : (
        <DateRangePicker
          from={picked?.kind === 'range' ? picked.from : undefined}
          to={picked?.kind === 'range' ? picked.to : undefined}
          onChange={chooseRange}
          placeholder="Pick dates"
          presets
        />
      )}
    </div>
  );
}

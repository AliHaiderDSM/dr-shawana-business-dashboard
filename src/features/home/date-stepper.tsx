import { addDays, addMonths, addYears, parseISO, startOfMonth, startOfYear } from 'date-fns';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { isoDate } from '@/lib/format';

export type StepUnit = 'day' | 'month' | 'year';

const LENGTH: Record<StepUnit, number> = { day: 10, month: 7, year: 4 };
const YEARS = 5;

const shift = (unit: StepUnit, date: string, by: number) => {
  const day = parseISO(date);
  if (unit === 'day') return isoDate(addDays(day, by));
  return isoDate(unit === 'month' ? addMonths(startOfMonth(day), by) : addYears(startOfYear(day), by));
};

const asDate = (unit: StepUnit, value: string) =>
  unit === 'day' ? value : unit === 'month' ? `${value}-01` : `${value}-01-01`;

export function DateStepper({
  unit,
  date,
  onChange,
}: {
  unit: StepUnit;
  date: string | null;
  onChange: (date: string | null) => void;
}) {
  const today = isoDate();
  const chosen = date ?? today;
  const value = chosen.slice(0, LENGTH[unit]);
  const current = today.slice(0, LENGTH[unit]);
  const pick = (next: string) => onChange(next.slice(0, LENGTH[unit]) >= current ? null : next);
  const thisYear = Number(today.slice(0, 4));
  const years = Array.from({ length: YEARS }, (_, i) => String(thisYear - i));
  if (unit === 'year' && !years.includes(value)) years.push(value);
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="outline"
        size="icon"
        className="size-9 shrink-0"
        aria-label={`Previous ${unit}`}
        onClick={() => pick(shift(unit, chosen, -1))}
      >
        <ChevronLeft />
      </Button>
      {unit === 'year' ? (
        <Select value={value} onValueChange={(year) => pick(asDate('year', year))}>
          <SelectTrigger aria-label="Year" className="h-9 min-w-0 grow">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {years.map((year) => (
              <SelectItem key={year} value={year}>
                {year}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <Input
          type={unit === 'day' ? 'date' : 'month'}
          aria-label={unit === 'day' ? 'Day' : 'Month'}
          className="h-9 min-w-0 grow"
          value={value}
          max={current}
          onChange={(e) => (e.target.value ? pick(asDate(unit, e.target.value)) : onChange(null))}
        />
      )}
      <Button
        variant="outline"
        size="icon"
        className="size-9 shrink-0"
        aria-label={`Next ${unit}`}
        disabled={value >= current}
        onClick={() => pick(shift(unit, chosen, 1))}
      >
        <ChevronRight />
      </Button>
      {value < current ? (
        <Button
          variant="ghost"
          size="icon"
          className="size-9 shrink-0"
          aria-label={unit === 'day' ? 'Back to today' : `Back to this ${unit}`}
          title={unit === 'day' ? 'Back to today' : `Back to this ${unit}`}
          onClick={() => onChange(null)}
        >
          <X />
        </Button>
      ) : null}
    </div>
  );
}

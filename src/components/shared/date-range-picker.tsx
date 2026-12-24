import { addMonths, addWeeks, endOfMonth, endOfWeek, startOfMonth, startOfWeek } from 'date-fns';
import { CalendarIcon, X } from 'lucide-react';
import { useState } from 'react';
import type { DateRange } from 'react-day-picker';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatDate, isoDate } from '@/lib/format';
import { cn } from '@/lib/utils';

interface DateRangePickerProps {
  from?: string;
  to?: string;
  onChange: (range: { from?: string; to?: string }) => void;
  placeholder?: string;
  className?: string;
  presets?: boolean;
}

const WEEK = { weekStartsOn: 1 } as const;

function presetRanges(now: Date) {
  const week = (offset: number) => {
    const day = addWeeks(now, offset);
    return { from: isoDate(startOfWeek(day, WEEK)), to: isoDate(endOfWeek(day, WEEK)) };
  };
  const month = (offset: number) => {
    const day = addMonths(now, offset);
    return { from: isoDate(startOfMonth(day)), to: isoDate(endOfMonth(day)) };
  };
  return [
    { label: 'Today', range: { from: isoDate(now), to: isoDate(now) } },
    { label: 'This week', range: week(0) },
    { label: 'Next week', range: week(1) },
    { label: 'Last week', range: week(-1) },
    { label: 'This month', range: month(0) },
    { label: 'Next month', range: month(1) },
    { label: 'Last month', range: month(-1) },
  ];
}

function presetLabel(from: string, to: string | undefined) {
  return presetRanges(new Date()).find((p) => p.range.from === from && p.range.to === (to ?? from))?.label;
}

export function DateRangePicker({
  from,
  to,
  onChange,
  placeholder = 'Date range',
  className,
  presets = false,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const selected: DateRange | undefined = from
    ? { from: new Date(from), to: to ? new Date(to) : undefined }
    : undefined;
  const named = presets && from ? presetLabel(from, to) : undefined;
  const label = from
    ? named
      ? named
      : to && to !== from
        ? `${formatDate(from)} – ${formatDate(to)}`
        : formatDate(from)
    : placeholder;

  return (
    <div className={cn('flex items-center', className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className={cn(
              'h-9 justify-start font-normal',
              !from && 'text-muted-foreground',
              from && 'rounded-r-none',
            )}
          >
            <CalendarIcon />
            <span className="truncate">{label}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="flex w-auto p-0" align="start">
          {presets ? (
            <div className="flex w-32 flex-col gap-0.5 border-r p-2">
              {presetRanges(new Date()).map((preset) => (
                <Button
                  key={preset.label}
                  variant="ghost"
                  size="sm"
                  className={cn(
                    'justify-start font-normal',
                    named === preset.label && 'bg-primary-soft text-primary-soft-foreground',
                  )}
                  onClick={() => {
                    onChange(preset.range);
                    setOpen(false);
                  }}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          ) : null}
          <Calendar
            mode="range"
            numberOfMonths={2}
            selected={selected}
            defaultMonth={selected?.from}
            onSelect={(range) =>
              onChange({
                from: range?.from ? isoDate(range.from) : undefined,
                to: range?.to ? isoDate(range.to) : undefined,
              })
            }
          />
        </PopoverContent>
      </Popover>
      {from ? (
        <Button
          variant="outline"
          size="icon"
          className="size-9 rounded-l-none border-l-0"
          aria-label="Clear dates"
          onClick={() => onChange({})}
        >
          <X />
        </Button>
      ) : null}
    </div>
  );
}

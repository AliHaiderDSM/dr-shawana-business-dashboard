import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { shiftMonth } from './constants';

export function MonthFilter({
  month,
  picked,
  current,
  onChange,
  className,
}: {
  month: string;
  picked: boolean;
  current: string;
  onChange: (month: string | null) => void;
  className?: string;
}) {
  const from = month || current;
  return (
    <div className={cn('flex items-center gap-1', className)}>
      {picked ? (
        <Button
          variant="ghost"
          size="icon"
          className="size-9 shrink-0"
          aria-label="Follow the dashboard dates again"
          title="Follow the dashboard dates again"
          onClick={() => onChange(null)}
        >
          <X />
        </Button>
      ) : null}
      <Button
        variant="outline"
        size="icon"
        className="size-9 shrink-0"
        aria-label="Previous month"
        onClick={() => onChange(shiftMonth(from, -1))}
      >
        <ChevronLeft />
      </Button>
      <Input
        type="month"
        aria-label="Month"
        className="h-9 w-40 min-w-0 grow"
        value={month}
        max={current}
        onChange={(e) => onChange(e.target.value && e.target.value <= current ? e.target.value : null)}
      />
      <Button
        variant="outline"
        size="icon"
        className="size-9 shrink-0"
        aria-label="Next month"
        disabled={from >= current}
        onClick={() => onChange(shiftMonth(from, 1))}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}

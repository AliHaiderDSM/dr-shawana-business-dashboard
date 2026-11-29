import { cn } from '@/lib/utils';
import type { Appointment } from '@redux/features/appointments';
import { MODE_LABELS, VISIT_LABELS } from './constants';

export function VisitCell({
  mode,
  visitType,
}: {
  mode: Appointment['mode'];
  visitType: Appointment['visitType'];
}) {
  return (
    <div className="flex flex-col items-start gap-1 text-sm">
      <span>{MODE_LABELS[mode]}</span>
      <span
        className={cn(
          'rounded-full border px-2 py-0.5 text-[11px] leading-none font-medium',
          visitType === 'followup'
            ? 'border-info/30 bg-info-soft text-info-soft-foreground'
            : 'border-success/30 bg-success-soft text-success-soft-foreground',
        )}
      >
        {VISIT_LABELS[visitType]}
      </span>
    </div>
  );
}

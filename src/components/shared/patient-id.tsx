import { cn } from '@/lib/utils';

export function patientIdLabel(no: number | null | undefined) {
  return no ? `#${no}` : '';
}

export function PatientId({
  no,
  className,
}: {
  no: number | null | undefined;
  className?: string;
}) {
  if (!no) return null;
  return (
    <span className={cn('font-medium tabular-nums text-muted-foreground', className)}>#{no}</span>
  );
}

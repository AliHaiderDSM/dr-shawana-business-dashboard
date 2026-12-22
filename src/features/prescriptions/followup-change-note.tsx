import { Monitor, Smartphone } from 'lucide-react';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Prescription } from '@redux/features/prescriptions';

export function FollowupChangeNote({
  change,
  compact = false,
  className,
}: {
  change: Prescription['followupChange'];
  compact?: boolean;
  className?: string;
}) {
  if (!change) return null;
  const fromApp = change.via === 'app';
  const Icon = fromApp ? Smartphone : Monitor;
  const where = fromApp ? 'Changed in the doctor app' : 'Changed on the dashboard';
  const detail = [change.by, formatDateTime(change.at)].filter(Boolean).join(' · ');
  return (
    <span
      className={cn('flex items-center gap-1.5 text-xs text-muted-foreground', className)}
      title={`${where}${detail ? ` · ${detail}` : ''}`}
    >
      <Icon className={cn('size-3.5 shrink-0', fromApp ? 'text-info' : 'text-muted-foreground')} />
      <span className={cn(compact && 'truncate')}>
        {compact ? (fromApp ? 'Changed in app' : 'Changed on dashboard') : where}
        {!compact && detail ? ` · ${detail}` : ''}
      </span>
    </span>
  );
}

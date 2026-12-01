import { formatDate } from '@/lib/format';

export function EntryByCell({ at, name }: { at: string; name?: string | null }) {
  return (
    <div className="whitespace-nowrap">
      <div className="text-xs text-muted-foreground tabular-nums">{formatDate(at, 'dd-MM-yyyy hh:mm a')}</div>
      <div>{name ?? '—'}</div>
    </div>
  );
}

export interface ProductLabels {
  name: string;
  serials: string[];
}

const REPLACEMENT_STATES: Record<string, string> = {
  pending_approval: 'Replacement · waiting for approval',
  approved: 'Replacement · approved, not sent',
  rejected: 'Replacement · rejected',
  sent: 'Replacement · sent',
};

export function replacementState(status: string) {
  return REPLACEMENT_STATES[status] ?? `Replacement · ${status}`;
}

export function formatLabels(labels: ProductLabels[] | string[] | null | undefined) {
  const list = (labels ?? []).flatMap((l) => (typeof l === 'string' ? [l] : l.serials));
  return list.join(', ');
}

export function LabelsCell({ labels }: { labels: ProductLabels[] | string[] | null | undefined }) {
  const list = formatLabels(labels);
  if (!list) return <span className="text-muted-foreground">—</span>;
  return <span className="font-mono text-xs">{list}</span>;
}

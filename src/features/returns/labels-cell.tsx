export interface ProductLabels {
  name: string;
  serials: string[];
}

export function formatLabels(labels: ProductLabels[] | null | undefined) {
  return (labels ?? []).map((l) => `${l.name}: ${l.serials.join(', ')}`).join('; ');
}

export function LabelsCell({ labels }: { labels: ProductLabels[] | null | undefined }) {
  if (!labels?.length) return <span className="text-muted-foreground">—</span>;
  return (
    <ul className="space-y-0.5 text-xs">
      {labels.map((l) => (
        <li key={l.name}>
          {labels.length > 1 ? <span className="text-muted-foreground">{l.name}: </span> : null}
          <span className="font-mono">{l.serials.join(', ')}</span>
        </li>
      ))}
    </ul>
  );
}

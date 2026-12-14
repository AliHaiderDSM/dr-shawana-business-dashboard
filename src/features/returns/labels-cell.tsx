import type { CellValue } from '@/lib/xlsx';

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

export interface ExportLine {
  name: string;
  qty: number;
  labels: string[];
}

type ExportCells = Record<string, CellValue>;

export function productRows(head: ExportCells, lines: ExportLine[]): ExportCells[] {
  const cellsOf = (line: ExportLine | undefined): ExportCells => ({
    items: line?.name ?? null,
    totalQty: line ? line.qty : null,
    labels: line?.labels.join(', ') || null,
  });
  const [first, ...rest] = lines;
  return [{ ...head, ...cellsOf(first) }, ...rest.map(cellsOf)];
}

export function linesFromItems(
  items: { product?: { name: string } | null; qty: string; serial?: string | null }[],
): ExportLine[] {
  const merged = new Map<string, ExportLine>();
  for (const item of items) {
    const name = item.product?.name ?? 'Product';
    const line = merged.get(name) ?? { name, qty: 0, labels: [] };
    line.qty += Number(item.qty);
    if (item.serial) line.labels.push(item.serial);
    merged.set(name, line);
  }
  return [...merged.values()];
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

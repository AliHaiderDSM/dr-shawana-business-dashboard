import type { Schemas } from '@/lib/api/types';
import { downloadXlsx, type CellValue } from '@/lib/xlsx';
import type { SaleReplacement, SaleReturn } from '@redux/features/returns';
import { PAYMENT_STATUS_LABELS, SALE_TYPE_LABELS } from '../sales/constants';
import { REASON_LABELS } from './constants';
import { replacementState } from './labels-cell';

type Summary = Schemas['SaleSummary'];
type Row = CellValue[];

const HEADER = [
  'Entry',
  'No.',
  'Date',
  'Invoice',
  'Customer',
  'Phone',
  'Sale type',
  'Reason',
  'Product',
  'Labels',
  'Qty',
  'Unit price',
  'Discount',
  'Actual amount',
  'Received',
  'Remaining',
  'Refund',
  'Status',
];

interface Head {
  entry: string;
  no: string;
  date: string | null | undefined;
  invoice: string | null | undefined;
  customer: string | null | undefined;
  phone: string | null | undefined;
  saleType: string | null | undefined;
  reason: string | null;
}

interface Line {
  product: string;
  labels: string[];
  qty: number | null;
  unitPrice: number | null;
  discount: number | null;
  actual: number | null;
}

interface Amounts {
  received: number | null;
  remaining: number | null;
  refund: number | null;
  status: string | null;
}

const num = (value: string | number | null | undefined) =>
  value === null || value === undefined || value === '' ? null : Number(value);

const day = (iso: string | null | undefined) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00`) : null);

function block(head: Head, lines: Line[], amounts: Amounts): Row[] {
  const headCells: Row = [
    head.entry,
    head.no,
    day(head.date),
    head.invoice ?? null,
    head.customer ?? null,
    head.phone ?? null,
    head.saleType ?? null,
    head.reason,
  ];
  const blank: Row = headCells.map(() => null);
  const amountCells: Row = [amounts.received, amounts.remaining, amounts.refund, amounts.status];
  const noAmounts: Row = amountCells.map(() => null);
  const rows = lines.map((line, index): Row => [
    ...(index === 0 ? headCells : blank),
    line.product,
    line.labels.join(', ') || null,
    line.qty,
    line.unitPrice,
    line.discount,
    line.actual,
    ...(index === 0 ? amountCells : noAmounts),
  ]);
  if (rows.length === 0) rows.push([...headCells, null, null, null, null, null, null, ...amountCells]);
  return rows;
}

function saleHead(sale: SaleReturn['sale'], summary: Summary | undefined): Head {
  return {
    entry: 'Sale',
    no: sale?.invoiceNo ?? '',
    date: sale?.date,
    invoice: sale?.invoiceNo,
    customer: sale?.patient?.name,
    phone: sale?.patient?.phone,
    saleType: summary
      ? (SALE_TYPE_LABELS[summary.saleType as keyof typeof SALE_TYPE_LABELS] ?? summary.saleType)
      : null,
    reason: null,
  };
}

function saleBlock(sale: SaleReturn['sale'], summary: Summary | undefined): Row[] {
  const lines: Line[] = (summary?.lines ?? []).map((l) => ({
    product: l.name,
    labels: l.labels,
    qty: Number(l.qty),
    unitPrice: num(l.unitPrice),
    discount: num(l.discount),
    actual: num(l.lineTotal),
  }));
  if (summary && Number(summary.saleDiscount) > 0) {
    lines.push({
      product: 'Sale discount',
      labels: [],
      qty: null,
      unitPrice: null,
      discount: num(summary.saleDiscount),
      actual: -Number(summary.saleDiscount),
    });
  }
  return block(saleHead(sale, summary), lines, {
    received: num(summary?.received),
    remaining: num(summary?.remaining),
    refund: null,
    status: summary
      ? (PAYMENT_STATUS_LABELS[summary.paymentStatus as keyof typeof PAYMENT_STATUS_LABELS] ??
        summary.paymentStatus)
      : null,
  });
}

function netUnit(summary: Summary | undefined, productId: string, name: string) {
  const line =
    summary?.lines.find((l) => l.productId === productId) ?? summary?.lines.find((l) => l.name === name);
  if (!line || !Number(line.qty)) return null;
  return Number(line.lineTotal) / Number(line.qty);
}

function valuedLines(
  summary: Summary | undefined,
  items: { productId: string; product?: { name: string } | null; qty: string }[],
  labelsOf: (productId: string, name: string) => string[],
): Line[] {
  const merged = new Map<string, { productId: string; name: string; qty: number }>();
  for (const item of items) {
    const name = item.product?.name ?? 'Product';
    const line = merged.get(item.productId) ?? { productId: item.productId, name, qty: 0 };
    line.qty += Number(item.qty);
    merged.set(item.productId, line);
  }
  return [...merged.values()].map(({ productId, name, qty }) => {
    const unit = netUnit(summary, productId, name);
    return {
      product: name,
      labels: labelsOf(productId, name),
      qty,
      unitPrice: unit === null ? null : Math.round(unit * 100) / 100,
      discount: null,
      actual: unit === null ? null : Math.round(unit * qty * 100) / 100,
    };
  });
}

export function exportReturnsExcel(returns: SaleReturn[], filename = 'returns') {
  const rows: Row[] = [];
  for (const r of returns) {
    const summary = r.sale?.summary;
    const lines = valuedLines(summary, r.items, (productId) =>
      r.items.filter((i) => i.productId === productId && i.serial).map((i) => i.serial as string),
    );
    rows.push(
      ...saleBlock(r.sale, summary),
      ...block(
        {
          ...saleHead(r.sale, summary),
          entry: 'Return',
          no: r.returnNo,
          date: r.date,
          reason: REASON_LABELS[r.reason],
        },
        lines,
        {
          received: null,
          remaining: null,
          refund: num(r.refundAmount),
          status: r.status === 'completed' ? 'Inspected' : 'Awaiting inspection',
        },
      ),
      [],
    );
  }
  downloadXlsx([HEADER, ...rows], filename, 'Returns');
}

export function exportReplacementsExcel(replacements: SaleReplacement[], filename = 'replacements') {
  const rows: Row[] = [];
  for (const r of replacements) {
    const summary = r.saleSummary;
    const sale = r.sale as SaleReturn['sale'];
    const lines = valuedLines(summary, r.items, (_productId, name) =>
      (r.labels ?? []).filter((l) => l.name === name).flatMap((l) => l.serials),
    );
    const leftover = (r.labels ?? [])
      .filter((l) => !lines.some((line) => line.product === l.name))
      .flatMap((l) => l.serials);
    if (leftover.length && lines[0]) lines[0].labels = [...lines[0].labels, ...leftover];
    rows.push(
      ...saleBlock(sale, summary),
      ...block(
        {
          ...saleHead(sale, summary),
          entry: 'Replacement',
          no: r.replacementNo,
          date: r.date,
          reason: REASON_LABELS[r.reason],
        },
        lines,
        {
          received: null,
          remaining: null,
          refund: null,
          status: `${replacementState(r.status)}${r.sentOn ? ` on ${r.sentOn}` : ''}`,
        },
      ),
      [],
    );
  }
  downloadXlsx([HEADER, ...rows], filename, 'Replacements');
}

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
  'Gross amount',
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
  qty: number;
  unitPrice: number | null;
  gross: number | null;
  discount: number | null;
  actual: number | null;
}

interface Total {
  label: string;
  qty: number;
  gross: number | null;
  discount: number | null;
  actual: number | null;
  received: number | null;
  remaining: number | null;
  refund: number | null;
  status: string | null;
}

const num = (value: string | number | null | undefined) =>
  value === null || value === undefined || value === '' ? null : Number(value);

const day = (iso: string | null | undefined) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00`) : null);

function block(head: Head, lines: Line[], total: Total): Row[] {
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
  const rows = lines.map((line, index): Row => [
    ...(index === 0 ? headCells : blank),
    line.product,
    line.labels.join(', ') || null,
    line.qty,
    line.unitPrice,
    line.gross,
    line.discount,
    line.actual,
    null,
    null,
    null,
    null,
  ]);
  if (rows.length === 0) rows.push([...headCells, ...Array<CellValue>(11).fill(null)]);
  rows.push([
    ...blank,
    total.label,
    null,
    total.qty,
    null,
    total.gross,
    total.discount,
    total.actual,
    total.received,
    total.remaining,
    total.refund,
    total.status,
  ]);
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
    gross: num(l.grossAmount),
    discount: num(l.discount),
    actual: num(l.lineTotal),
  }));
  if (summary && Number(summary.saleDiscount) > 0) {
    lines.push({
      product: 'Sale discount',
      labels: [],
      qty: 0,
      unitPrice: null,
      gross: null,
      discount: num(summary.saleDiscount),
      actual: -Number(summary.saleDiscount),
    });
  }
  return block(saleHead(sale, summary), lines, {
    label: 'Sale total',
    qty: num(summary?.totalQty) ?? 0,
    gross: num(summary?.grossAmount),
    discount: num(summary?.discountTotal),
    actual: num(summary?.total),
    received: num(summary?.received),
    remaining: num(summary?.remaining),
    refund: null,
    status: summary
      ? (PAYMENT_STATUS_LABELS[summary.paymentStatus as keyof typeof PAYMENT_STATUS_LABELS] ??
        summary.paymentStatus)
      : null,
  });
}

function netUnit(summary: Summary | undefined, productId: string, name: string | undefined) {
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
  const merged = new Map<string, Line & { productId: string }>();
  for (const item of items) {
    const name = item.product?.name ?? 'Product';
    const line = merged.get(item.productId) ?? {
      productId: item.productId,
      product: name,
      labels: labelsOf(item.productId, name),
      qty: 0,
      unitPrice: null,
      gross: null,
      discount: null,
      actual: null,
    };
    line.qty += Number(item.qty);
    merged.set(item.productId, line);
  }
  return [...merged.values()].map(({ productId, ...line }) => {
    const unit = netUnit(summary, productId, line.product);
    const value = unit === null ? null : Math.round(unit * line.qty * 100) / 100;
    return {
      ...line,
      unitPrice: unit === null ? null : Math.round(unit * 100) / 100,
      gross: value,
      actual: value,
    };
  });
}

const sumOf = (lines: Line[], key: 'qty' | 'actual') => lines.reduce((sum, l) => sum + (l[key] ?? 0), 0);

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
          label: 'Return total',
          qty: sumOf(lines, 'qty'),
          gross: sumOf(lines, 'actual'),
          discount: null,
          actual: sumOf(lines, 'actual'),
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
    const sale = r.sale ? { ...r.sale, patient: r.sale.patient } : null;
    const lines = valuedLines(summary, r.items, (_productId, name) =>
      (r.labels ?? []).filter((l) => l.name === name).flatMap((l) => l.serials),
    );
    const leftover = (r.labels ?? [])
      .filter((l) => !lines.some((line) => line.product === l.name))
      .flatMap((l) => l.serials);
    if (leftover.length && lines[0]) lines[0].labels = [...lines[0].labels, ...leftover];
    rows.push(
      ...saleBlock(sale as SaleReturn['sale'], summary),
      ...block(
        {
          ...saleHead(sale as SaleReturn['sale'], summary),
          entry: 'Replacement',
          no: r.replacementNo,
          date: r.date,
          reason: REASON_LABELS[r.reason],
        },
        lines,
        {
          label: 'Replacement total',
          qty: sumOf(lines, 'qty'),
          gross: sumOf(lines, 'actual'),
          discount: null,
          actual: sumOf(lines, 'actual'),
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

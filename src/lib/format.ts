import { endOfMonth, format, formatDistanceToNowStrict, isValid, parseISO, startOfMonth } from 'date-fns';
import { currencySymbol, getRegion, onRegionChange } from './region';

function buildFormatters() {
  const { locale, currency } = getRegion();
  return {
    money: new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }),
    amount: new Intl.NumberFormat(locale, { minimumFractionDigits: 0, maximumFractionDigits: 2 }),
    quantity: new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }),
    integer: new Intl.NumberFormat(locale),
    compact: new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }),
  };
}

let formatters = buildFormatters();
onRegionChange(() => {
  formatters = buildFormatters();
});

const toNumber = (value: string | number | null | undefined) =>
  value === null || value === undefined || value === '' ? null : Number(value);

export function formatMoney(value: string | number | null | undefined, fallback = '—') {
  const n = toNumber(value);
  return n === null || Number.isNaN(n) ? fallback : formatters.money.format(n).replace('Rs', 'Rs ');
}

export function formatAmount(value: string | number | null | undefined, fallback = '—') {
  const n = toNumber(value);
  return n === null || Number.isNaN(n) ? fallback : formatters.amount.format(n);
}

export function formatCompactMoney(value: string | number | null | undefined) {
  const n = toNumber(value);
  if (n === null || Number.isNaN(n)) return '—';
  const symbol = currencySymbol();
  return symbol.length > 1
    ? `${symbol} ${formatters.compact.format(n)}`
    : `${symbol}${formatters.compact.format(n)}`;
}

export function formatQuantity(value: string | number | null | undefined, fallback = '—') {
  const n = toNumber(value);
  return n === null || Number.isNaN(n) ? fallback : formatters.quantity.format(n);
}

export function formatCount(value: number | null | undefined) {
  return value === null || value === undefined ? '—' : formatters.integer.format(value);
}

function toDate(value: string | Date | null | undefined) {
  if (!value) return null;
  const date = typeof value === 'string' ? parseISO(value) : value;
  return isValid(date) ? date : null;
}

export function formatDate(value: string | Date | null | undefined, pattern = 'dd MMM yyyy') {
  const date = toDate(value);
  return date ? format(date, pattern) : '—';
}

export function formatDateTime(value: string | Date | null | undefined) {
  return formatDate(value, 'dd MMM yyyy, h:mm a');
}

export function formatRelative(value: string | Date | null | undefined) {
  const date = toDate(value);
  return date ? `${formatDistanceToNowStrict(date)} ago` : '—';
}

export function isoDate(value: Date = new Date()) {
  return format(value, 'yyyy-MM-dd');
}

export function currentMonthQuery(now: Date = new Date()) {
  return new URLSearchParams({ from: isoDate(startOfMonth(now)), to: isoDate(endOfMonth(now)) }).toString();
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

export function titleCase(value: string) {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

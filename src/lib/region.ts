export interface Region {
  code: 'pk' | 'us';
  country: string;
  currency: string;
  locale: string;
  timeZone: string;
  phoneExample: string;
  clinic: boolean;
  onlineDeliveryCharge: string;
  directOnlineSales?: boolean;
}

const PAKISTAN: Region = {
  code: 'pk',
  country: 'Pakistan',
  currency: 'PKR',
  locale: 'en-PK',
  timeZone: 'Asia/Karachi',
  phoneExample: '923001234567',
  clinic: true,
  onlineDeliveryCharge: '0.00',
  directOnlineSales: false,
};

let current: Region = PAKISTAN;
const listeners = new Set<() => void>();

export function getRegion() {
  return current;
}

export function setRegion(next: Region | null | undefined) {
  const region = next ?? PAKISTAN;
  if (
    region.code === current.code &&
    region.currency === current.currency &&
    region.locale === current.locale
  )
    return;
  current = region;
  listeners.forEach((listener) => listener());
}

export function onRegionChange(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function currencySymbol() {
  return current.currency === 'PKR' ? 'Rs' : current.currency === 'USD' ? '$' : current.currency;
}

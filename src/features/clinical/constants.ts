import { formatQuantity } from '@/lib/format';
import type { BhrtEntry, BloodTest, MedicalRecordType } from '@redux/features/clinical/types';

export const BLOOD_TESTS: { test: BloodTest; label: string; unit: string; internationalUnit: string }[] = [
  { test: 'fsh', label: 'FSH', unit: 'mIU/mL', internationalUnit: 'IU/L' },
  { test: 'estradiol', label: 'Estradiol', unit: 'pg/mL', internationalUnit: 'pmol/L' },
  { test: 'testosterone_free', label: 'Testosterone (Free)', unit: 'pg/mL', internationalUnit: 'pmol/L' },
  { test: 'testosterone_total', label: 'Testosterone (Total)', unit: 'ng/dL', internationalUnit: 'nmol/L' },
  { test: 'dhea_s', label: 'DHEA-Sulphate', unit: 'µg/dL', internationalUnit: 'µmol/L' },
  { test: 'vit_d3', label: 'Vit D3', unit: 'ng/mL', internationalUnit: 'nmol/L' },
  { test: 'tsh', label: 'TSH', unit: 'µIU/mL', internationalUnit: 'mIU/L' },
  { test: 'ferritin', label: 'Ferritin', unit: 'ng/mL', internationalUnit: 'µg/L' },
  { test: 'b12', label: 'B12', unit: 'pg/mL', internationalUnit: 'pmol/L' },
  { test: 'progesterone', label: 'Progesterone', unit: 'ng/mL', internationalUnit: 'nmol/L' },
  { test: 'lh', label: 'LH', unit: 'mIU/mL', internationalUnit: 'IU/L' },
  { test: 'shbg', label: 'SHBG', unit: 'nmol/L', internationalUnit: 'nmol/L' },
  { test: 'prolactin', label: 'Prolactin', unit: 'ng/mL', internationalUnit: 'mIU/L' },
  { test: 'amh', label: 'AMH', unit: 'ng/mL', internationalUnit: 'pmol/L' },
  { test: 'cortisol', label: 'Cortisol', unit: 'µg/dL', internationalUnit: 'nmol/L' },
];

export const BLOOD_TEST_LABELS = Object.fromEntries(BLOOD_TESTS.map((t) => [t.test, t.label])) as Record<
  BloodTest,
  string
>;

export const BHRT_STATUS_LABELS: Record<BhrtEntry['status'], string> = {
  on: 'On',
  off: 'Off',
  recommended: 'Recommended',
  other: 'Other',
};

export const RECORD_TYPE_LABELS: Record<MedicalRecordType, string> = {
  medical_record: 'Blood / Lab Report',
  imaging: 'Ultrasound / X-ray',
};

interface RecordedBloodValue {
  value: string;
  unit: string;
  qualifier: '<' | '>' | null;
  us: string | null;
  international: string | null;
}

export function bloodValueTexts(test: BloodTest, point: RecordedBloodValue) {
  const units = BLOOD_TESTS.find((t) => t.test === test);
  const sign = point.qualifier ?? '';
  if (point.us === null || point.international === null || !units)
    return { us: `${sign}${formatQuantity(point.value)} ${point.unit}`, international: null };
  return {
    us: `${sign}${formatQuantity(point.us)} ${units.unit}`,
    international:
      units.unit === units.internationalUnit
        ? null
        : `${sign}${formatQuantity(point.international)} ${units.internationalUnit}`,
  };
}

export const BLOOD_VALUE_PATTERN = /^[<>]?\s*\d{1,8}(\.\d{1,3})?$/;

export function parseBloodValue(text: string) {
  const trimmed = text.trim();
  const qualifier: '<' | '>' | null = trimmed.startsWith('<') ? '<' : trimmed.startsWith('>') ? '>' : null;
  return { value: trimmed.replace(/^[<>]\s*/, ''), qualifier };
}

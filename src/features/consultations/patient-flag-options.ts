import type { ConsultationFlags } from '@redux/features/consultations';
import { VISIT_CATEGORIES, visitCategoryOf } from './visit-categories';

type Affordability = NonNullable<ConsultationFlags['affordability']>;
type UnaffordableItem = NonNullable<ConsultationFlags['unaffordableItem']>;
type FinancialAssistance = NonNullable<ConsultationFlags['financialAssistance']>;

export const AFFORDABILITY: { value: Affordability; label: string }[] = [
  { value: 'no_budget_constraints', label: 'No Budget Constraints' },
  { value: 'limited_budget', label: 'Limited Budget' },
  { value: 'unable_to_afford', label: 'Unable to Afford' },
];

export const UNAFFORDABLE: { value: UnaffordableItem; label: string }[] = [
  { value: 'medication', label: 'Medication' },
  { value: 'follow_up_appointment', label: 'Follow-up Appointment' },
  { value: 'skincare', label: 'Skincare' },
  { value: 'supplements', label: 'Supplements' },
];

export const ASSISTANCE: { value: FinancialAssistance; label: string }[] = [
  { value: 'off_25', label: '25% Off' },
  { value: 'off_50', label: '50% Off' },
  { value: 'complimentary', label: '100% Eligible (Complimentary)' },
];

export const PATIENT_FLAG_FILTERS: { value: string; label: string }[] = [
  { value: 'loyal_patient', label: 'Loyal Patient' },
  { value: 'financial_assistance', label: 'Financial Assistance' },
  ...AFFORDABILITY,
  ...VISIT_CATEGORIES.map((category) => ({ value: `category:${category.value}`, label: category.label })),
];

export const PATIENT_FLAG_DETAILS: Record<
  string,
  { allLabel: string; options: { value: string; label: string }[] }
> = {
  financial_assistance: { allLabel: 'Any level', options: ASSISTANCE },
  unable_to_afford: { allLabel: 'Anything', options: UNAFFORDABLE },
};

export function patientFlagQuery(flag: string | undefined, detail: string | undefined) {
  if (!flag) return undefined;
  if (flag === 'loyal_patient' || flag.startsWith('category:')) return flag;
  if (flag === 'financial_assistance') return detail ? `financial_assistance:${detail}` : flag;
  if (flag === 'unable_to_afford' && detail) return `unaffordable:${detail}`;
  return `affordability:${flag}`;
}

export function flagBadges(flags: ConsultationFlags & { category?: string | null }) {
  const badges: string[] = [];
  if (flags.loyalPatient) badges.push('Loyal Patient');
  const category = visitCategoryOf(flags.category);
  if (category) badges.push(category.label);
  const assistance = ASSISTANCE.find((a) => a.value === flags.financialAssistance);
  if (assistance) badges.push(`Assistance ${assistance.label.replace(' (Complimentary)', '')}`);
  const affordability = AFFORDABILITY.find((a) => a.value === flags.affordability);
  if (affordability) {
    const item = UNAFFORDABLE.find((u) => u.value === flags.unaffordableItem);
    badges.push(item ? `${affordability.label}: ${item.label}` : affordability.label);
  }
  return badges;
}

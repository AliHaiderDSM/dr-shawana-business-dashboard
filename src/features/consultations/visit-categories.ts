import type { ConsultationCategory, SettableConsultationCategory } from '@redux/features/consultations';

export interface VisitCategoryOption<T extends ConsultationCategory = ConsultationCategory> {
  value: T;
  label: string;
  tone: string;
}

export const VISIT_CATEGORIES: VisitCategoryOption<SettableConsultationCategory>[] = [
  { value: 'celebrity', label: 'Celebrity', tone: 'border-warning bg-warning-soft text-warning' },
  { value: 'male_patient', label: 'Male Patient', tone: 'border-info bg-info-soft text-info' },
  { value: 'transgender', label: 'Transgender', tone: 'border-primary bg-primary-soft text-primary' },
  { value: 'cancer_survivor', label: 'Cancer Survivor', tone: 'border-success bg-success-soft text-success' },
  {
    value: 'medical_professional',
    label: 'Medical Professional',
    tone: 'border-chart-2 bg-chart-2/10 text-chart-2',
  },
  { value: 'vip', label: 'VIP', tone: 'border-chart-4 bg-chart-4/10 text-chart-4' },
  {
    value: 'complex_case',
    label: 'Complex Cases',
    tone: 'border-destructive bg-destructive-soft text-destructive',
  },
  { value: 'challenging', label: 'Challenging', tone: 'border-chart-5 bg-chart-5/10 text-chart-5' },
  { value: 'bitter', label: 'Bitter', tone: 'border-chart-1 bg-chart-1/10 text-chart-1' },
  { value: 'overseas', label: 'Overseas', tone: 'border-chart-3 bg-chart-3/10 text-chart-3' },
];

export const OLD_VISIT_CATEGORIES: VisitCategoryOption[] = [
  { value: 'serious', label: 'Serious', tone: 'border-border bg-muted text-muted-foreground' },
  { value: 'moderate', label: 'Moderate', tone: 'border-border bg-muted text-muted-foreground' },
  { value: 'mild', label: 'Mild', tone: 'border-border bg-muted text-muted-foreground' },
  { value: 'follow_up', label: 'Follow up', tone: 'border-border bg-muted text-muted-foreground' },
];

export const visitCategoryOf = (value: string | null | undefined) =>
  [...VISIT_CATEGORIES, ...OLD_VISIT_CATEGORIES].find((c) => c.value === value) ?? null;

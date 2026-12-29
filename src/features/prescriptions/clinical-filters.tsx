import { FilterCombobox } from '@/components/shared/list-filters';
import type { ListState } from '@/hooks/use-list-state';
import { SECTIONS, type FieldDef } from '../consultations/clinical-fields';

type Option = { value: string; label: string };
type ChecksField = Extract<FieldDef, { kind: 'checks' }>;

const remarks = SECTIONS.clinical_assessment.fields.filter(
  (field): field is ChecksField => field.kind === 'checks',
);

const groupsOf = (key: string) => remarks.find((field) => field.key === key)?.groups ?? [];

const flat = (key: string): Option[] =>
  groupsOf(key).flatMap((group) => group.options.map(([value, label]) => ({ value, label })));

const group = (key: string, title: string): Option[] =>
  (groupsOf(key).find((g) => g.title === title)?.options ?? []).map(([value, label]) => ({ value, label }));

const shortTitle = (title = '') => title.replace(/\s*\(.*\)$/, '');

const therapies: Option[] = [
  ...groupsOf('treatmentPlan')
    .filter((g) => g.title !== 'Other')
    .flatMap((g) =>
      g.options.map(([value, label]) => ({
        value,
        label: label === 'Dose change' ? `${shortTitle(g.title)}: dose change` : label,
      })),
    ),
  ...group('treatmentPlan', 'Other').filter((option) => option.value === 'referred_to_specialist'),
];

const CLINICAL_FILTERS: { name: string; label: string; width: string; options: Option[] }[] = [
  { name: 'menopauseStage', label: 'Menopause stage', width: 'w-44', options: flat('menopauseStage') },
  { name: 'menopauseType', label: 'Menopause type', width: 'w-44', options: flat('menopauseType') },
  { name: 'complaint', label: 'Complaint', width: 'w-40', options: flat('complaints') },
  {
    name: 'adherence',
    label: 'Treatment adherence',
    width: 'w-48',
    options: group('clinicalStatus', 'Treatment adherence'),
  },
  {
    name: 'progress',
    label: 'Clinical progress',
    width: 'w-44',
    options: group('clinicalStatus', 'Clinical progress'),
  },
  { name: 'treatment', label: 'Treatment plan', width: 'w-44', options: therapies },
];

export const OTHER_DIAGNOSES_STAGE = 'other_diagnoses';

export const CLINICAL_FILTER_NAMES = [...CLINICAL_FILTERS.map((filter) => filter.name), 'diagnosis'];

export function ClinicalFilters({ list }: { list: ListState }) {
  return (
    <>
      {CLINICAL_FILTERS.map((filter) => (
        <FilterCombobox
          key={filter.name}
          list={list}
          name={filter.name}
          allLabel={filter.label}
          className={filter.width}
          contentClassName="w-80"
          options={filter.options}
        />
      ))}
      {list.filters.menopauseStage === OTHER_DIAGNOSES_STAGE ? (
        <FilterCombobox
          list={list}
          name="diagnosis"
          allLabel="Other clinical diagnosis"
          className="w-52"
          contentClassName="w-80"
          options={flat('diagnoses')}
        />
      ) : null}
    </>
  );
}

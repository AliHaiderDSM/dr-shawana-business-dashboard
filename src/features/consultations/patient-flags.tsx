import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { toastError } from '@/lib/api/errors';
import { cn } from '@/lib/utils';
import {
  useSetConsultationCategoryMutation,
  useSetConsultationFlagsMutation,
  type Consultation,
  type ConsultationFlags,
  type ConsultationFlagsChange,
  type SettableConsultationCategory,
} from '@redux/features/consultations';
import { OLD_VISIT_CATEGORIES, VISIT_CATEGORIES } from './visit-categories';

type Affordability = NonNullable<ConsultationFlags['affordability']>;
type UnaffordableItem = NonNullable<ConsultationFlags['unaffordableItem']>;
type FinancialAssistance = NonNullable<ConsultationFlags['financialAssistance']>;

const SELECTED = 'border-primary bg-primary-soft text-primary-soft-foreground';

const AFFORDABILITY: { value: Affordability; label: string }[] = [
  { value: 'no_budget_constraints', label: 'No Budget Constraints' },
  { value: 'limited_budget', label: 'Limited Budget' },
  { value: 'unable_to_afford', label: 'Unable to Afford' },
];

const UNAFFORDABLE: { value: UnaffordableItem; label: string }[] = [
  { value: 'medication', label: 'Medication' },
  { value: 'follow_up_appointment', label: 'Follow-up Appointment' },
  { value: 'skincare', label: 'Skincare' },
  { value: 'supplements', label: 'Supplements' },
];

const ASSISTANCE: { value: FinancialAssistance; label: string }[] = [
  { value: 'off_25', label: '25% Off' },
  { value: 'off_50', label: '50% Off' },
  { value: 'complimentary', label: '100% Eligible (Complimentary)' },
];

function Chip({
  label,
  active,
  tone = SELECTED,
  disabled,
  onClick,
}: {
  label: string;
  active: boolean;
  tone?: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:opacity-60',
        active ? tone : 'border-border bg-background text-muted-foreground hover:bg-accent',
      )}
    >
      {label}
    </button>
  );
}

function Options<T extends string>({
  id,
  title,
  value,
  options,
  disabled,
  onChange,
}: {
  id: string;
  title: string;
  value: T | null;
  options: { value: T; label: string }[];
  disabled: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <div className="mt-3 rounded-lg border bg-muted/40 p-4">
      <div id={id} className="mb-3 text-sm font-semibold">
        {title}
      </div>
      <RadioGroup
        aria-labelledby={id}
        value={value ?? ''}
        disabled={disabled}
        onValueChange={(next) => onChange(next as T)}
        className="gap-2.5"
      >
        {options.map((option) => (
          <div key={option.value} className="flex items-center gap-2.5">
            <RadioGroupItem value={option.value} id={`${id}-${option.value}`} />
            <Label htmlFor={`${id}-${option.value}`} className="cursor-pointer font-normal">
              {option.label}
            </Label>
          </div>
        ))}
      </RadioGroup>
    </div>
  );
}

function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="border-t pt-4 first:border-t-0 first:pt-0">
      {title ? <div className="mb-2 text-xs font-medium text-muted-foreground">{title}</div> : null}
      {children}
    </div>
  );
}

export function PatientFlags({ consultation }: { consultation: Consultation }) {
  const [setCategory, categoryState] = useSetConsultationCategoryMutation();
  const [setFlags, flagsState] = useSetConsultationFlagsMutation();
  const flags = consultation.flags;
  const [assistanceOpen, setAssistanceOpen] = useState(flags.financialAssistance !== null);
  const busy = categoryState.isLoading || flagsState.isLoading;
  const current = consultation.category;
  const older = OLD_VISIT_CATEGORIES.find((c) => c.value === current);

  const chooseCategory = (category: SettableConsultationCategory | null, label: string) =>
    setCategory({ consultation, category })
      .unwrap()
      .then(() => toast.success(category ? `Marked ${label}` : 'Flag cleared'))
      .catch(toastError);

  const save = (change: ConsultationFlagsChange) =>
    setFlags({ consultation, flags: change }).unwrap().catch(toastError);

  const toggleAssistance = () => {
    if (assistanceOpen) {
      setAssistanceOpen(false);
      if (flags.financialAssistance) void save({ financialAssistance: null });
    } else setAssistanceOpen(true);
  };

  return (
    <div className="space-y-4">
      <Group>
        <div className="mb-2 text-sm font-semibold">Patient Flags</div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Chip
            label="Loyal Patient"
            active={flags.loyalPatient}
            disabled={busy}
            onClick={() => void save({ loyalPatient: !flags.loyalPatient })}
          />
          {VISIT_CATEGORIES.map((option) => {
            const active = current === option.value;
            return (
              <Chip
                key={option.value}
                label={option.label}
                active={active}
                tone={option.tone}
                disabled={busy}
                onClick={() => void chooseCategory(active ? null : option.value, option.label)}
              />
            );
          })}
          {older ? (
            <Chip
              label={older.label}
              active
              tone={older.tone}
              disabled={busy}
              onClick={() => void chooseCategory(null, older.label)}
            />
          ) : null}
        </div>
      </Group>

      <Group title="Treatment Affordability">
        <div className="flex flex-wrap gap-1.5">
          {AFFORDABILITY.map((option) => {
            const active = flags.affordability === option.value;
            return (
              <Chip
                key={option.value}
                label={option.label}
                active={active}
                disabled={busy}
                onClick={() => void save({ affordability: active ? null : option.value })}
              />
            );
          })}
        </div>
        {flags.affordability === 'unable_to_afford' ? (
          <Options
            id="unable-to-afford"
            title="Unable to Afford"
            value={flags.unaffordableItem}
            options={UNAFFORDABLE}
            disabled={busy}
            onChange={(unaffordableItem) => void save({ unaffordableItem })}
          />
        ) : null}
      </Group>

      <Group>
        <Chip
          label="Financial Assistance Eligible"
          active={assistanceOpen}
          disabled={busy}
          onClick={toggleAssistance}
        />
        {assistanceOpen ? (
          <Options
            id="financial-assistance"
            title="Financial Assistance Level"
            value={flags.financialAssistance}
            options={ASSISTANCE}
            disabled={busy}
            onChange={(financialAssistance) => void save({ financialAssistance })}
          />
        ) : null}
      </Group>
    </div>
  );
}

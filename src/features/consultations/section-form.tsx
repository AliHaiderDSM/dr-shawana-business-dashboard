import { CheckCircle2, Circle, History, Loader2, Save } from 'lucide-react';
import { useEffect, type ReactNode, useState } from 'react';
import { useForm, useFormContext, useWatch, type Control } from 'react-hook-form';
import { toast } from 'sonner';
import { ChoiceField } from '@/components/shared/choice-field';
import { RichTextEditor } from '@/components/shared/rich-text';
import { TextField, TextareaField } from '@/components/shared/form-fields';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { applyServerErrors } from '@/lib/api/errors';
import { formatDate, formatRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  useSaveConsultationSectionMutation,
  type Consultation,
  type SectionState,
} from '@redux/features/consultations';
import {
  MRS_LABELS,
  MRS_SCORES,
  SCAN_STATUSES,
  type Choice,
  type FieldDef,
  type FormValues,
  type SectionDef,
} from './clinical-fields';
import { isVisible, sectionResolver, toApiData, toFormValues } from './clinical-form';
import { OccupationField } from './occupation-field';
import { SymptomsField } from './symptoms-field';
import { FamilyField } from './family-field';
import { FieldHistoryButton, PreviousVisitsProvider, type PreviousEntry } from './field-history';
import { appointmentNumber } from '@/features/appointments/constants';

export type FieldControl = Control<FormValues>;

const YES_NO: Choice[] = [
  ['yes', 'Yes'],
  ['no', 'No'],
];

const toOptions = (choices: readonly Choice[]) => choices.map(([value, label]) => ({ value, label }));

const SURGERY_YEARS = Array.from({ length: new Date().getFullYear() - 1949 }, (_, i) =>
  String(new Date().getFullYear() - i),
);

function CheckGroupField({
  control,
  field,
  disabled,
}: {
  control: FieldControl;
  field: Extract<FieldDef, { kind: 'checks' }>;
  disabled?: boolean;
}) {
  const values = useWatch({ control }) as FormValues;
  const required = field.required || Boolean(field.requiredWhen?.(values));
  return (
    <FormField
      control={control}
      name={field.key}
      render={({ field: f }) => {
        const selected = new Set((f.value as string[] | undefined) ?? []);
        const known = new Set(field.groups.flatMap((g) => g.options.map(([v]) => v)));
        const older = [...selected].filter((v) => !known.has(v));
        const noneValues = field.allNoneLabel
          ? field.groups.flatMap((g) => g.options.map(([v]) => v).filter((v) => v.startsWith('no_')))
          : [];
        const allNone =
          noneValues.length > 0 &&
          noneValues.every((v) => selected.has(v)) &&
          [...selected].every((v) => noneValues.includes(v));
        const lockedByNone = disabled || allNone;
        const setAllNone = (checked: boolean) =>
          f.onChange(checked ? noneValues : [...selected].filter((v) => !noneValues.includes(v)));
        const toggle = (value: string, checked: boolean, groupValues: string[], single = false) => {
          const next = new Set(selected);
          if (checked) {
            if (single) for (const v of groupValues) next.delete(v);
            const none = groupValues.find((v) => v.startsWith('no_'));
            if (value === none) for (const v of groupValues) next.delete(v);
            else if (none) next.delete(none);
            next.add(value);
          } else next.delete(value);
          f.onChange([...next]);
        };
        return (
          <FormItem>
            <FormLabel className={cn(field.groups.some((g) => g.title) && 'text-base font-semibold')}>
              {field.label}
              {required ? <span className="text-destructive">*</span> : null}
            </FormLabel>
            <div className="space-y-4">
              {field.groups.map((group, index) => (
                <div key={group.title ?? index} className="space-y-2">
                  {group.title ? (
                    <div className="text-xs font-medium text-muted-foreground">
                      {group.title}
                      {group.required ? <span className="text-destructive">*</span> : null}
                    </div>
                  ) : null}
                  <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2 xl:grid-cols-3">
                    {group.options.map(([value, label]) => (
                      <label
                        key={value}
                        className={cn(
                          'flex cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2 text-sm transition-colors hover:bg-muted/50',
                          selected.has(value) && 'border-primary/50 bg-primary-soft/50',
                          lockedByNone && 'cursor-not-allowed opacity-70',
                        )}
                      >
                        <Checkbox
                          checked={selected.has(value)}
                          disabled={lockedByNone}
                          onCheckedChange={(checked) =>
                            toggle(
                              value,
                              checked === true,
                              group.options.map(([v]) => v),
                              group.single,
                            )
                          }
                          className="mt-0.5"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              {field.allNoneLabel ? (
                <label
                  className={cn(
                    'flex w-fit cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted/50',
                    allNone && 'border-primary/50 bg-primary-soft/50',
                    disabled && 'cursor-not-allowed opacity-70',
                  )}
                >
                  <Checkbox
                    checked={allNone}
                    disabled={disabled}
                    onCheckedChange={(checked) => setAllNone(checked === true)}
                  />
                  <span>{field.allNoneLabel}</span>
                </label>
              ) : null}
              {older.length ? (
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span>Ticked earlier:</span>
                  {older.map((value) => (
                    <label key={value} className="flex items-center gap-1.5 rounded-md border px-2 py-1">
                      <Checkbox
                        checked
                        disabled={disabled}
                        onCheckedChange={() => toggle(value, false, [])}
                      />
                      <span className="capitalize">{value.replace(/_/g, ' ')}</span>
                    </label>
                  ))}
                </div>
              ) : null}
            </div>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}

function MrsField({
  control,
  field,
  disabled,
}: {
  control: FieldControl;
  field: FieldDef;
  disabled?: boolean;
}) {
  return (
    <FormField
      control={control}
      name={field.key}
      render={({ field: f }) => (
        <FormItem className="flex flex-col gap-2 border-b py-3 last:border-b-0 md:flex-row md:items-center md:justify-between">
          <FormLabel className="font-normal">{field.label}</FormLabel>
          <FormControl>
            <ToggleGroup
              type="single"
              variant="outline"
              disabled={disabled}
              value={(f.value as string | null | undefined) ?? ''}
              onValueChange={(value) => f.onChange(value || null)}
              className="shrink-0"
            >
              {MRS_SCORES.map((score, index) => (
                <ToggleGroupItem
                  key={score}
                  value={score}
                  title={MRS_LABELS[index]}
                  className="h-9 w-10 data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                >
                  {score}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </FormControl>
        </FormItem>
      )}
    />
  );
}

function ScanField({
  control,
  field,
  disabled,
}: {
  control: FieldControl;
  field: Extract<FieldDef, { kind: 'scan' }>;
  disabled?: boolean;
}) {
  const status = useWatch({ control, name: `${field.key}.status` }) as unknown as string | null;
  return (
    <div className="space-y-4 rounded-lg border p-4">
      <div className="text-sm font-semibold">{field.label}</div>
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_12rem]">
        <ChoiceField
          control={control}
          name={`${field.key}.status`}
          label="Result"
          options={toOptions(SCAN_STATUSES)}
          allowClear
        />
        <FormField
          control={control}
          name={`${field.key}.year`}
          render={({ field: f }) => (
            <FormItem>
              <FormLabel>Year</FormLabel>
              <FormControl>
                <select
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm shadow-xs"
                  disabled={disabled}
                  value={typeof f.value === 'string' ? f.value : ''}
                  onChange={(e) => f.onChange(e.target.value)}
                >
                  <option value="">Choose year</option>
                  {SURGERY_YEARS.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      {status === 'abnormal' ? (
        <TextareaField
          control={control}
          name={`${field.key}.abnormalDetails`}
          label="Abnormal details"
          required
          rows={2}
          disabled={disabled}
        />
      ) : null}
      {field.extraKey ? (
        <TextField
          control={control}
          name={field.extraKey}
          label={field.extraLabel ?? ''}
          disabled={disabled}
        />
      ) : null}
    </div>
  );
}

function SurgeriesField({
  control,
  field,
  disabled,
}: {
  control: FieldControl;
  field: Extract<FieldDef, { kind: 'surgeries' }>;
  disabled?: boolean;
}) {
  return (
    <FormField
      control={control}
      name={field.key}
      render={({ field: f }) => {
        const list = (f.value as { type: string; year: string; years?: string[] }[] | undefined) ?? [];
        const find = (type: string) => list.find((s) => s.type === type);
        const setYears = (type: string, years: string[]) =>
          f.onChange(list.map((s) => (s.type === type ? { ...s, years, year: years[0] ?? '' } : s)));
        const yearSelect = (label: string, value: string, onPick: (year: string) => void) => (
          <select
            aria-label={label}
            className="h-8 w-28 rounded-md border bg-background px-2 text-sm"
            disabled={disabled}
            value={value}
            onChange={(e) => onPick(e.target.value)}
          >
            <option value="">Year</option>
            {SURGERY_YEARS.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        );
        return (
          <FormItem>
            <FormLabel>{field.label}</FormLabel>
            <div className="grid gap-2 sm:grid-cols-2">
              {field.options.map(([value, label]) => {
                const entry = find(value);
                return (
                  <div
                    key={value}
                    className={cn(
                      'flex flex-wrap items-center gap-3 rounded-md border px-3 py-2 text-sm',
                      entry && 'border-primary/50 bg-primary-soft/50',
                    )}
                  >
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                      <Checkbox
                        checked={Boolean(entry)}
                        disabled={disabled}
                        onCheckedChange={(checked) =>
                          f.onChange(
                            checked === true
                              ? [
                                  ...list.filter((s) =>
                                    value === 'no_surgery' ? false : s.type !== 'no_surgery',
                                  ),
                                  value === 'c_section'
                                    ? { type: value, year: '', years: [''] }
                                    : { type: value, year: '' },
                                ]
                              : list.filter((s) => s.type !== value),
                          )
                        }
                      />
                      <span className="truncate">{label}</span>
                    </label>
                    {entry && value === 'c_section' ? (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">How many</span>
                        <CountInput
                          value={entry.years?.length || 1}
                          disabled={disabled}
                          onChange={(count) => {
                            const current = entry.years?.length ? entry.years : [entry.year ?? ''];
                            setYears(
                              value,
                              Array.from({ length: count }, (_, i) => current[i] ?? ''),
                            );
                          }}
                        />
                      </div>
                    ) : null}
                    {entry && value === 'c_section' ? (
                      <div className="flex basis-full flex-wrap gap-2">
                        {(entry.years?.length ? entry.years : [entry.year ?? '']).map((year, index, all) => (
                          <div key={index} className="flex items-center gap-1.5">
                            <span className="text-xs text-muted-foreground">{index + 1}.</span>
                            {yearSelect(`C-Section ${index + 1} year`, year, (picked) =>
                              setYears(
                                value,
                                all.map((y, i) => (i === index ? picked : y)),
                              ),
                            )}
                          </div>
                        ))}
                      </div>
                    ) : entry && value !== 'no_surgery' ? (
                      <select
                        aria-label={`${label} year`}
                        className="h-8 w-28 rounded-md border bg-background px-2 text-sm"
                        disabled={disabled}
                        value={entry.year}
                        onChange={(e) =>
                          f.onChange(list.map((s) => (s.type === value ? { ...s, year: e.target.value } : s)))
                        }
                      >
                        <option value="">Year</option>
                        {SURGERY_YEARS.map((year) => (
                          <option key={year} value={year}>
                            {year}
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </FormItem>
        );
      }}
    />
  );
}

function CountInput({
  value,
  disabled,
  onChange,
}: {
  value: number;
  disabled?: boolean;
  onChange: (count: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      min={1}
      max={10}
      aria-label="How many C-Sections"
      className="h-8 w-16 rounded-md border bg-background px-2 text-sm"
      disabled={disabled}
      value={draft ?? String(value)}
      onChange={(e) => {
        const text = e.target.value;
        setDraft(text);
        const count = Number(text);
        if (Number.isInteger(count) && count >= 1 && count <= 10) onChange(count);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

function BoolField({
  control,
  field,
  disabled,
}: {
  control: FieldControl;
  field: FieldDef;
  disabled?: boolean;
}) {
  return (
    <FormField
      control={control}
      name={field.key}
      render={({ field: f }) => (
        <FormItem>
          <label className="flex h-9 cursor-pointer items-center gap-2.5 text-sm">
            <Checkbox
              checked={f.value === true}
              disabled={disabled}
              onCheckedChange={(checked) => f.onChange(checked === true)}
            />
            {field.label}
          </label>
        </FormItem>
      )}
    />
  );
}

function numberInput(key: string, integer: boolean | undefined, raw: string) {
  if (integer) return raw.replace(/\D/g, '').slice(0, 3);
  if (key === 'heightFeet') {
    const digits = raw.replace(/\D/g, '').slice(0, 3);
    return digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits;
  }
  const cleaned = raw.replace(/[^\d.]/g, '');
  const [whole = '', ...rest] = cleaned.split('.');
  return rest.length ? `${whole.slice(0, 3)}.${rest.join('').slice(0, 2)}` : whole.slice(0, 3);
}

const BMI_MIN = 15;
const BMI_MAX = 40;

const BMI_BANDS = [
  { upTo: 18.5, label: 'Underweight', bar: 'bg-info', chip: 'bg-info-soft text-info-soft-foreground' },
  {
    upTo: 25,
    label: 'Normal weight',
    bar: 'bg-success',
    chip: 'bg-success-soft text-success-soft-foreground',
  },
  { upTo: 30, label: 'Overweight', bar: 'bg-warning', chip: 'bg-warning-soft text-warning-soft-foreground' },
  {
    upTo: 35,
    label: 'Obesity',
    bar: 'bg-destructive/60',
    chip: 'bg-destructive-soft text-destructive-soft-foreground',
  },
  {
    upTo: BMI_MAX,
    label: 'Severe obesity',
    bar: 'bg-destructive',
    chip: 'bg-destructive-soft text-destructive-soft-foreground',
  },
];

const BAND_WIDTHS = BMI_BANDS.map(
  (b, index) => ((b.upTo - (BMI_BANDS[index - 1]?.upTo ?? BMI_MIN)) / (BMI_MAX - BMI_MIN)) * 100,
);

const bmiPercent = (value: number) =>
  ((Math.min(Math.max(value, BMI_MIN), BMI_MAX) - BMI_MIN) / (BMI_MAX - BMI_MIN)) * 100;

function BmiReadout() {
  const { control } = useFormContext<FormValues>();
  const weight = Number(useWatch({ control, name: 'weightKg' }));
  const heightFeet = Number(useWatch({ control, name: 'heightFeet' }));
  const meters = heightFeet * 0.3048;
  const bmi = weight > 0 && meters > 0 ? weight / (meters * meters) : null;
  const band = bmi === null ? null : (BMI_BANDS.find((b) => bmi < b.upTo) ?? BMI_BANDS[BMI_BANDS.length - 1]);
  return (
    <div className="space-y-2">
      <Label>Body mass index</Label>
      <div className="relative overflow-hidden rounded-2xl border border-border/60 bg-card/60 p-5 shadow-sm backdrop-blur-xl">
        <div className="pointer-events-none absolute -top-16 -right-12 size-44 rounded-full bg-primary/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-10 size-44 rounded-full bg-success/10 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">BMI</div>
            {bmi === null ? (
              <div className="mt-1 text-sm text-muted-foreground">Enter weight and height to see the BMI</div>
            ) : (
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-4xl font-semibold tracking-tight tabular-nums">{bmi.toFixed(1)}</span>
                <span className="text-sm text-muted-foreground">kg/m²</span>
              </div>
            )}
          </div>
          {band ? (
            <span
              className={cn(
                'rounded-full border border-border/40 px-3 py-1 text-sm font-medium shadow-xs backdrop-blur',
                band.chip,
              )}
            >
              {band.label}
            </span>
          ) : null}
        </div>
        <div className="relative mt-6">
          <div className={cn('flex h-3 gap-0.5 overflow-hidden rounded-full', bmi === null && 'opacity-40')}>
            {BMI_BANDS.map((b, index) => (
              <span
                key={b.label}
                className={cn('h-full', b.bar)}
                style={{ width: `${BAND_WIDTHS[index]}%` }}
              />
            ))}
          </div>
          {bmi !== null ? (
            <span
              className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-background bg-foreground shadow-md ring-1 ring-border transition-[left] duration-500"
              style={{ left: `${bmiPercent(bmi)}%` }}
              aria-hidden
            />
          ) : null}
          <div className="relative mt-2 h-4 text-[11px] text-muted-foreground tabular-nums">
            {[18.5, 25, 30, 35].map((mark) => (
              <span key={mark} className="absolute -translate-x-1/2" style={{ left: `${bmiPercent(mark)}%` }}>
                {mark}
              </span>
            ))}
          </div>
        </div>
        <div className="relative mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          {BMI_BANDS.map((b, index) => (
            <span key={b.label} className="inline-flex items-center gap-1.5">
              <span className={cn('size-2 rounded-full', b.bar)} />
              {b.label}
              <span className="tabular-nums opacity-70">
                {index === 0
                  ? '< 18.5'
                  : index === BMI_BANDS.length - 1
                    ? '35+'
                    : `${BMI_BANDS[index - 1]?.upTo ?? ''}–${(b.upTo - 0.1).toFixed(1)}`}
              </span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function FieldRenderer({ field, disabled }: { field: FieldDef; disabled?: boolean }) {
  const { control } = useFormContext<FormValues>();
  const required = 'required' in field ? field.required : undefined;
  const description = 'description' in field ? field.description : undefined;
  switch (field.kind) {
    case 'heading':
      return (
        <div className="border-b pt-2 pb-2">
          <h3 className="text-sm font-semibold">{field.label}</h3>
          {description ? <p className="mt-0.5 text-sm text-muted-foreground">{description}</p> : null}
        </div>
      );
    case 'textarea':
      return field.key === 'majorComplaint' ? (
        <div className="space-y-2">
          <TextareaField
            control={control}
            name={field.key}
            label={field.label}
            required={required}
            description={description}
            disabled={disabled}
            rows={3}
          />
          <div className="flex justify-end">
            <FieldHistoryButton
              title="Major complaint history"
              columns={[
                { key: 'majorComplaint', label: 'Major complaint' },
                { key: 'currentMedications', label: 'Current medications' },
              ]}
            />
          </div>
        </div>
      ) : (
        <TextareaField
          control={control}
          name={field.key}
          label={field.label}
          required={required}
          description={description}
          disabled={disabled}
          rows={3}
        />
      );
    case 'richtext':
      return (
        <FormField
          control={control}
          name={field.key}
          render={({ field: f, fieldState }) => (
            <FormItem>
              <FormLabel>
                {field.label}
                {required ? <span className="text-destructive">*</span> : null}
              </FormLabel>
              <FormControl>
                <RichTextEditor
                  value={typeof f.value === 'string' ? f.value : ''}
                  onChange={(html) => f.onChange(html ?? '')}
                  onBlur={f.onBlur}
                  disabled={disabled}
                  invalid={Boolean(fieldState.error)}
                />
              </FormControl>
              {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
              <FormMessage />
            </FormItem>
          )}
        />
      );
    case 'number':
      return (
        <FormField
          control={control}
          name={field.key}
          render={({ field: f }) => (
            <FormItem>
              <FormLabel>
                {field.label}
                {required ? <span className="text-destructive">*</span> : null}
              </FormLabel>
              <FormControl>
                <Input
                  value={typeof f.value === 'string' || typeof f.value === 'number' ? String(f.value) : ''}
                  onChange={(e) => f.onChange(numberInput(field.key, field.integer, e.target.value))}
                  onBlur={f.onBlur}
                  name={f.name}
                  ref={f.ref}
                  disabled={disabled}
                  inputMode={field.integer || field.key === 'heightFeet' ? 'numeric' : 'decimal'}
                  autoComplete="off"
                />
              </FormControl>
              {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
              <FormMessage />
            </FormItem>
          )}
        />
      );
    case 'bmi':
      return (
        <div className="space-y-2">
          <BmiReadout />
          <div className="flex justify-end">
            <FieldHistoryButton
              title="Weight, height and BMI history"
              columns={[
                { key: 'weightKg', label: 'Weight (kg)' },
                { key: 'heightFeet', label: 'Height (ft)' },
                { key: 'bmi', label: 'BMI' },
                {
                  key: 'bmiCategory',
                  label: 'Category',
                  format: (v) => (v ? String(v).replace(/_/g, ' ') : '—'),
                },
              ]}
            />
          </div>
        </div>
      );
    case 'date':
    case 'text':
      return (
        <TextField
          control={control}
          name={field.key}
          label={field.label}
          type={field.kind === 'date' ? 'date' : 'text'}
          required={required}
          description={description}
          disabled={disabled}
        />
      );
    case 'yesNo':
      return (
        <ChoiceField
          control={control}
          name={field.key}
          label={field.label}
          required={required}
          options={toOptions(YES_NO)}
          allowClear
        />
      );
    case 'choice':
      return (
        <ChoiceField
          control={control}
          name={field.key}
          label={field.label}
          required={required}
          options={toOptions(field.options)}
          allowClear
        />
      );
    case 'bool':
      return <BoolField control={control} field={field} disabled={disabled} />;
    case 'occupation':
      return <OccupationField control={control} field={field} disabled={disabled} />;
    case 'checks':
      return field.severityKey ? (
        <SymptomsField field={{ ...field, severityKey: field.severityKey }} disabled={disabled} />
      ) : (
        <CheckGroupField control={control} field={field} disabled={disabled} />
      );
    case 'mrs':
      return <MrsField control={control} field={field} disabled={disabled} />;
    case 'scan':
      return <ScanField control={control} field={field} disabled={disabled} />;
    case 'surgeries':
      return <SurgeriesField control={control} field={field} disabled={disabled} />;
    case 'family':
      return <FamilyField control={control} field={field} disabled={disabled} />;
  }
}

export function VisibleFields({ section, disabled }: { section: SectionDef; disabled?: boolean }) {
  const { control } = useFormContext<FormValues>();
  const values = useWatch({ control }) as FormValues;
  const mrsLayout = section.key === 'mrs_scale';
  return (
    <div className={cn('grid items-start gap-x-6 gap-y-5', !mrsLayout && 'md:grid-cols-2')}>
      {section.fields
        .filter((field) => isVisible(field, values))
        .map((field) => (
          <div
            key={field.key}
            className={cn(
              (field.kind === 'heading' || field.kind === 'bmi' || ('wide' in field && field.wide)) &&
                'md:col-span-2',
              mrsLayout && field.kind === 'mrs' && '-my-2.5',
            )}
          >
            <FieldRenderer field={field} disabled={disabled} />
          </div>
        ))}
    </div>
  );
}

interface SectionFormProps {
  consultation: Consultation;
  section: SectionDef;
  state: SectionState | null | undefined;
  defaults?: FormValues;
  previous?: PreviousEntry[];
  prefilledFrom?: PreviousEntry | null;
  readOnly?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  aside?: ReactNode;
  footer?: (saved: boolean) => ReactNode;
  onSaved?: () => void;
  saveBlockedBy?: string | null;
}

export function SectionForm({
  consultation,
  section,
  state,
  defaults,
  previous = [],
  prefilledFrom = null,
  readOnly,
  onDirtyChange,
  aside,
  footer,
  onSaved,
  saveBlockedBy,
}: SectionFormProps) {
  const [saveSection, save] = useSaveConsultationSectionMutation();
  const form = useForm<FormValues>({
    resolver: sectionResolver(section),
    defaultValues: toFormValues(section, state?.data, defaults),
  });
  const dirty = form.formState.isDirty;

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const submit = form.handleSubmit((values) => {
    if (saveBlockedBy) {
      toast.error(saveBlockedBy);
      return;
    }
    void saveSection({ consultation, key: section.key, data: toApiData(section, values) })
      .unwrap()
      .then(() => {
        form.reset(values);
        toast.success(`${section.title} saved`);
        onSaved?.();
      })
      .catch((error) => applyServerErrors(form, error));
  });

  return (
    <Form {...form}>
      <form
        onSubmit={submit}
        noValidate
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
            event.preventDefault();
            if (!save.isLoading && !readOnly) void submit();
          }
        }}
        className="space-y-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{section.title}</h2>
            {section.description ? (
              <p className="text-sm text-muted-foreground">{section.description}</p>
            ) : null}
          </div>
          <SaveState dirty={dirty} saving={save.isLoading} updatedAt={state?.updatedAt} />
        </div>
        {aside}
        {prefilledFrom && !state ? (
          <div className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary-soft/40 px-3 py-2 text-sm">
            <History className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>
              Filled in from the last visit, #{appointmentNumber(prefilledFrom)} on{' '}
              {formatDate(prefilledFrom.date)}. Change what is different today, then save.
            </span>
          </div>
        ) : null}
        <PreviousVisitsProvider entries={previous}>
          <fieldset
            disabled={readOnly}
            className={cn(
              'min-w-0',
              section.key === 'medical_history' && '[&_[data-slot=form-label]]:font-semibold',
            )}
          >
            <VisibleFields section={section} disabled={readOnly} />
          </fieldset>
        </PreviousVisitsProvider>
        <div className="sticky bottom-0 -mx-6 flex items-center justify-between gap-3 border-t bg-card/95 px-6 py-3 backdrop-blur">
          <span className="text-xs text-muted-foreground">Ctrl + S saves this section.</span>
          <div className="flex items-center gap-2">
            {footer?.(Boolean(state))}
            {readOnly ? null : (
              <Button type="submit" disabled={save.isLoading}>
                {save.isLoading ? <Loader2 className="animate-spin" /> : <Save />}
                {onSaved ? 'Save & next' : 'Save section'}
              </Button>
            )}
          </div>
        </div>
      </form>
    </Form>
  );
}

function SaveState({ dirty, saving, updatedAt }: { dirty: boolean; saving: boolean; updatedAt?: string }) {
  if (saving)
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" />
        Saving…
      </span>
    );
  if (dirty)
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-warning-soft-foreground">
        <Circle className="size-3 fill-warning text-warning" />
        Unsaved changes
      </span>
    );
  if (updatedAt)
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-success">
        <CheckCircle2 className="size-3.5" />
        Saved {formatRelative(updatedAt)}
      </span>
    );
  return <span className="text-xs text-muted-foreground">Not filled yet</span>;
}

import { Search, X } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { ErrorState } from '@/components/shared/error-state';
import { FormSheet } from '@/components/shared/form-sheet';
import { RichTextEditor, richTextIsEmpty } from '@/components/shared/rich-text';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api/client';
import { toastError } from '@/lib/api/errors';
import { formatDate } from '@/lib/format';
import {
  useAddTreatmentPlanMutation,
  useGetPlanOptionsQuery,
  useUpdateTreatmentPlanMutation,
  type PlanOption,
  type TreatmentPlan,
} from '@redux/features/clinical';

export type PlanFocus = 'medicines' | 'blood' | 'plan';

const COPY: Record<PlanFocus, { title: string; add: string; empty: string }> = {
  medicines: { title: 'Medicines', add: 'Add medicines', empty: 'Tick at least one medicine.' },
  blood: { title: 'Blood work', add: 'Add blood tests', empty: 'Tick at least one blood test.' },
  plan: { title: 'Plan of treatment', add: 'Add plan', empty: 'Write the plan of treatment first.' },
};

function groupOptions(options: PlanOption[], search: string) {
  const term = search.trim().toLowerCase();
  const groups = new Map<string, PlanOption[]>();
  for (const option of options) {
    if (term && !`${option.name} ${option.groupName}`.toLowerCase().includes(term)) continue;
    groups.set(option.groupName, [...(groups.get(option.groupName) ?? []), option]);
  }
  return [...groups];
}

function ItemPicker({
  label,
  options,
  saved,
  selected,
  onToggle,
}: {
  label: string;
  options: PlanOption[];
  saved: { catalogItemId: string; name: string }[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  const fieldId = useId();
  const [search, setSearch] = useState('');
  const groups = groupOptions(options, search);
  const names = new Map([
    ...saved.map((item) => [item.catalogItemId, item.name] as const),
    ...options.map((option) => [option.id, option.name] as const),
  ]);
  const chosen = selected.filter((id) => names.has(id));

  return (
    <div className="space-y-4">
      {chosen.length ? (
        <div className="flex flex-wrap gap-2">
          {chosen.map((id) => (
            <button
              key={id}
              type="button"
              aria-label={`Remove ${names.get(id)}`}
              onClick={() => onToggle(id)}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary-soft-foreground"
            >
              {names.get(id)}
              <X className="size-3" />
            </button>
          ))}
        </div>
      ) : null}
      <div className="relative">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.preventDefault();
          }}
          placeholder={`Search ${label.toLowerCase()}`}
          aria-label={`Search ${label.toLowerCase()}`}
          className="pl-9"
        />
      </div>
      {groups.length === 0 ? <p className="text-sm text-muted-foreground">Nothing found.</p> : null}
      {groups.map(([group, items]) => (
        <section key={group} className="space-y-1">
          <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{group}</h4>
          {items.map((option) => (
            <Label
              key={option.id}
              htmlFor={`${fieldId}-${option.id}`}
              className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-2 font-normal hover:bg-accent"
            >
              <Checkbox
                id={`${fieldId}-${option.id}`}
                checked={selected.includes(option.id)}
                onCheckedChange={() => onToggle(option.id)}
                className="mt-0.5"
              />
              <span className="min-w-0 space-y-0.5">
                <span className="block text-sm">{option.name}</span>
                {option.dose ? (
                  <span className="block text-xs text-muted-foreground">{option.dose}</span>
                ) : null}
              </span>
            </Label>
          ))}
        </section>
      ))}
    </div>
  );
}

export function PlanSheet({
  patientId,
  focus,
  existing,
  onClose,
}: {
  patientId: string;
  focus: PlanFocus;
  existing?: TreatmentPlan;
  onClose: () => void;
}) {
  const copy = COPY[focus];
  const [html, setHtml] = useState(existing?.plan ?? null);
  const [ids, setIds] = useState(() =>
    [...(existing?.medicines ?? []), ...(existing?.bloodWork ?? []), ...(existing?.imaging ?? [])].map(
      (item) => item.catalogItemId,
    ),
  );
  const options = useGetPlanOptionsQuery(undefined, { skip: focus === 'plan' });
  const [add, adding] = useAddTreatmentPlanMutation();
  const [update, updating] = useUpdateTreatmentPlanMutation();

  const toggle = (id: string) =>
    setIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const plan = richTextIsEmpty(html) ? null : html;
    if (!plan && ids.length === 0) {
      toast.error(copy.empty);
      return;
    }
    const body = { plan, catalogItemIds: ids };
    const request = existing
      ? update({ patientId, planId: existing.id, body }).unwrap()
      : add({ patientId, body }).unwrap();
    void request
      .then(() => {
        toast.success(`${copy.title} saved`);
        onClose();
      })
      .catch((error: unknown) => {
        if (!existing && error instanceof ApiError && error.status === 404)
          toast.error('You can add this only for patients who have an appointment or a chat with you.');
        else toastError(error);
      });
  };

  return (
    <FormSheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={existing ? `Edit ${copy.title.toLowerCase()}` : copy.add}
      description={`${existing ? `Dated ${formatDate(existing.date)}` : 'Dated today'}. The patient is notified and sees this in the app.`}
      onSubmit={submit}
      submitting={adding.isLoading || updating.isLoading}
      submitLabel={existing ? 'Save' : copy.add}
      size="lg"
    >
      {focus === 'plan' ? (
        <RichTextEditor
          value={html}
          onChange={setHtml}
          placeholder="Write the plan of treatment for this patient"
          minHeightClass="min-h-64"
        />
      ) : options.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : options.error ? (
        <ErrorState error={options.error} onRetry={() => void options.refetch()} />
      ) : (
        <ItemPicker
          label={copy.title}
          options={(focus === 'medicines' ? options.data?.medicines : options.data?.bloodWork) ?? []}
          saved={(focus === 'medicines' ? existing?.medicines : existing?.bloodWork) ?? []}
          selected={ids}
          onToggle={toggle}
        />
      )}
    </FormSheet>
  );
}

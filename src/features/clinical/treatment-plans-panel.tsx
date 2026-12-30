import {
  CalendarClock,
  ChevronDown,
  ExternalLink,
  FileHeart,
  FlaskConical,
  NotebookPen,
  Pencil,
  Pill,
  Plus,
  ScanLine,
  Stethoscope,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Panel } from '@/components/shared/panel';
import { RichTextView, richTextIsEmpty } from '@/components/shared/rich-text';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toastError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useTreatmentPlans, type TreatmentPlan } from '@redux/features/clinical';
import { NOTE_LABELS, PRINT_ORDER } from '@/features/prescriptions/constants';
import { FollowupChangeNote } from '@/features/prescriptions/followup-change-note';
import { PlanSheet, type PlanFocus } from './plan-sheet';
import { prescriptionsApi, type NoteKey, type Prescription } from '@redux/features/prescriptions';

const wasEdited = (plan: TreatmentPlan) =>
  new Date(plan.updatedAt).getTime() - new Date(plan.createdAt).getTime() > 5000;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

function Entry({
  date,
  doctor,
  summary,
  badge,
  defaultOpen,
  latest,
  children,
}: {
  date: string;
  doctor: string | null | undefined;
  summary: string;
  badge?: ReactNode;
  defaultOpen: boolean;
  latest: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <li className="relative pl-7">
      <span
        className={cn(
          'absolute top-4 left-0 size-3 rounded-full border-2 border-card ring-2',
          latest ? 'bg-primary ring-primary/30' : 'bg-muted-foreground/40 ring-border',
        )}
      />
      <article className={cn('rounded-lg border bg-card', open && 'shadow-xs')}>
        <header className="flex flex-wrap items-center gap-2 px-4 py-3">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            <ChevronDown
              className={cn(
                'size-4 shrink-0 text-muted-foreground transition-transform',
                !open && '-rotate-90',
              )}
            />
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{formatDate(date)}</span>
                {latest ? <StatusBadge tone="info">Latest</StatusBadge> : null}
              </span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                {doctor ? (
                  <span className="flex items-center gap-1.5">
                    <Stethoscope className="size-3.5" />
                    {doctor}
                  </span>
                ) : null}
                {!open ? <span>{summary}</span> : null}
              </span>
            </span>
          </button>
          {badge}
        </header>
        {open ? <div className="space-y-3 border-t px-4 py-3">{children}</div> : null}
      </article>
    </li>
  );
}

function Timeline<T>({
  items,
  icon,
  emptyTitle,
  emptyDescription,
  render,
}: {
  items: T[];
  icon: LucideIcon;
  emptyTitle: string;
  emptyDescription: string;
  render: (item: T, index: number) => ReactNode;
}) {
  if (!items.length) return <EmptyState icon={icon} title={emptyTitle} description={emptyDescription} />;
  return (
    <ol className="relative space-y-3 before:absolute before:top-5 before:bottom-5 before:left-[5px] before:w-0.5 before:bg-border">
      {items.map(render)}
    </ol>
  );
}

const updatedBadge = (plan: TreatmentPlan) =>
  wasEdited(plan) ? <StatusBadge tone="info">Updated {formatDate(plan.updatedAt)}</StatusBadge> : null;

function AddBar({ label, onAdd }: { label: string; onAdd: () => void }) {
  return (
    <div className="mb-3 flex justify-end">
      <Button size="sm" onClick={onAdd}>
        <Plus />
        {label}
      </Button>
    </div>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h4 className="border-b pb-1 text-sm font-semibold tracking-wide text-primary uppercase">{children}</h4>
  );
}

function PrescriptionBody({ prescription }: { prescription: Prescription }) {
  const notes = (prescription.notes ?? {}) as Partial<Record<NoteKey, string | null>>;
  const hasPlan = !richTextIsEmpty(prescription.planTreatment);
  return (
    <div className="space-y-4 text-sm">
      {prescription.diagnosis ? (
        <div className="grid gap-1 rounded-md bg-muted/40 px-3 py-2 sm:grid-cols-[6rem_1fr]">
          <span className="text-muted-foreground">Diagnosis</span>
          <span className="whitespace-pre-line">{prescription.diagnosis}</span>
        </div>
      ) : null}
      {PRINT_ORDER.map((block) => {
        const items = prescription.items.filter((i) => block.categories.includes(i.category));
        const note = block.note ? notes[block.note] : null;
        if (items.length === 0 && !note) return null;
        const groups = new Map<string, typeof items>();
        for (const item of items) groups.set(item.groupName, [...(groups.get(item.groupName) ?? []), item]);
        return (
          <section key={block.title} className="space-y-2">
            <SectionTitle>{block.title}</SectionTitle>
            {[...groups.entries()].map(([groupName, groupItems]) => (
              <div key={groupName}>
                <div className="text-xs font-medium text-muted-foreground">{groupName}</div>
                <ul className="mt-1 list-disc space-y-1 pl-5">
                  {groupItems.map((item) => (
                    <li key={item.id}>
                      <span className="font-medium">{item.name}</span>
                      {item.dose ? <span> — {item.dose}</span> : null}
                      {block.categories.includes('bhrt') && item.instructions ? (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          How to use: {item.instructions}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {note ? (
              <p>
                <span className="text-muted-foreground">
                  {block.note ? NOTE_LABELS[block.note] : 'Note'}:
                </span>{' '}
                {note}
              </p>
            ) : null}
          </section>
        );
      })}
      {hasPlan || prescription.followupDate ? (
        <section className="space-y-2">
          <SectionTitle>Plan of treatment</SectionTitle>
          {hasPlan ? <RichTextView value={prescription.planTreatment} /> : null}
          {prescription.followupDate ? (
            <p>
              <span className="font-semibold">Follow up date: </span>
              {formatDate(prescription.followupDate, 'dd-MM-yyyy')}
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

function PrescriptionEntry({ prescription, index }: { prescription: Prescription; index: number }) {
  return (
    <Entry
      date={prescription.date}
      doctor={prescription.doctor?.name}
      summary={`PRE#${prescription.prescriptionNo} · ${plural(prescription.items.length, 'item')}`}
      defaultOpen={index === 0}
      latest={index === 0}
      badge={
        <Button asChild variant="outline" size="sm">
          <Link to={`/print/prescription/${prescription.id}`}>
            <ExternalLink />
            PRE#{prescription.prescriptionNo}
          </Link>
        </Button>
      }
    >
      <PrescriptionBody prescription={prescription} />
    </Entry>
  );
}

function PrescriptionsTimeline({ patientId }: { patientId: string }) {
  const list = prescriptionsApi.useList({ patientId, page: 1, pageSize: 100, sort: '-date' });
  if (list.isLoading) return <Skeleton className="h-28 w-full" />;
  if (list.error) return <ErrorState error={list.error} onRetry={() => void list.refetch()} />;
  return (
    <Timeline
      items={list.data?.data ?? []}
      icon={FileHeart}
      emptyTitle="No prescriptions yet"
      emptyDescription="Prescriptions written for this patient show here."
      render={(p, index) => <PrescriptionEntry key={p.id} prescription={p} index={index} />}
    />
  );
}

function FollowUpEditor({ prescription }: { prescription: Prescription }) {
  const { can } = useAuth();
  const [save, saveState] = prescriptionsApi.useSave();
  const [value, setValue] = useState(prescription.followupDate ?? '');
  const changed = Boolean(value) && value !== prescription.followupDate;
  const tooEarly = Boolean(value) && value < prescription.date;

  const submit = () => {
    void save({ id: prescription.id, body: { followupDate: value } })
      .unwrap()
      .then(() => toast.success('Follow up date updated'))
      .catch((error) => toastError(error));
  };

  return (
    <div className="space-y-4 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs text-muted-foreground">Current follow up date</div>
          <div className="text-lg font-semibold">
            {prescription.followupDate ? formatDate(prescription.followupDate) : 'Not set'}
          </div>
          <FollowupChangeNote change={prescription.followupChange} />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
            <span>
              From PRE#{prescription.prescriptionNo} · {formatDate(prescription.date)}
            </span>
            {prescription.doctor?.name ? (
              <span className="flex items-center gap-1.5">
                <Stethoscope className="size-3.5" />
                {prescription.doctor.name}
              </span>
            ) : null}
          </div>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/follow-ups">
            <ExternalLink />
            Follow-up patients
          </Link>
        </Button>
      </div>
      {can('prescriptions.update') ? (
        <div className="flex flex-wrap items-end gap-3 border-t pt-4">
          <div className="space-y-1.5">
            <Label htmlFor={`followup-${prescription.id}`}>Change follow up date</Label>
            <Input
              id={`followup-${prescription.id}`}
              type="date"
              min={prescription.date}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              className="w-48"
            />
          </div>
          <Button onClick={submit} disabled={!changed || tooEarly || saveState.isLoading}>
            {saveState.isLoading ? 'Saving…' : 'Save'}
          </Button>
          {tooEarly ? (
            <p className="w-full text-sm text-destructive">
              The follow up date cannot be before the prescription date.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function FollowUpTab({ patientId }: { patientId: string }) {
  const list = prescriptionsApi.useList({ patientId, page: 1, pageSize: 100, sort: '-date' });
  if (list.isLoading) return <Skeleton className="h-28 w-full" />;
  if (list.error) return <ErrorState error={list.error} onRetry={() => void list.refetch()} />;
  const [latest, ...earlier] = list.data?.data ?? [];
  if (!latest)
    return (
      <EmptyState
        icon={CalendarClock}
        title="No follow up yet"
        description="The follow up date comes from the patient's latest prescription."
      />
    );
  const history = earlier.filter((p) => p.followupDate);
  return (
    <div className="space-y-4">
      <FollowUpEditor key={`${latest.id}-${latest.followupDate}`} prescription={latest} />
      {history.length ? (
        <div className="space-y-2">
          <SectionTitle>Earlier follow up dates</SectionTitle>
          <ul className="divide-y rounded-lg border text-sm">
            {history.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
                <span className="space-y-0.5">
                  <span className="block font-medium">{formatDate(p.followupDate)}</span>
                  <FollowupChangeNote change={p.followupChange} />
                </span>
                <span className="text-xs text-muted-foreground">
                  PRE#{p.prescriptionNo} · {formatDate(p.date)}
                  {p.doctor?.name ? ` · ${p.doctor.name}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function TreatmentPlansPanel({
  patientId,
  withPrescriptions = false,
}: {
  patientId: string;
  withPrescriptions?: boolean;
}) {
  const { can, me } = useAuth();
  const isDoctor = me?.role === 'doctor';
  const [sheet, setSheet] = useState<{ focus: PlanFocus; plan?: TreatmentPlan } | null>(null);
  const canViewPrescriptions = can('prescriptions.view');
  const plans = useTreatmentPlans(patientId);
  const all = plans.data ?? [];
  const written = all.filter((p) => !richTextIsEmpty(p.plan));
  const medicines = all.filter((p) => p.medicines.length);
  const bloodWork = all.filter((p) => p.bloodWork.length);
  const imaging = all.filter((p) => p.imaging.length);

  const entryBadge = (plan: TreatmentPlan, focus: PlanFocus, title: string) => (
    <>
      {updatedBadge(plan)}
      {isDoctor && plan.editable ? (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Edit ${title} of ${formatDate(plan.date)}`}
          onClick={() => setSheet({ focus, plan })}
        >
          <Pencil />
          Edit
        </Button>
      ) : null}
    </>
  );

  return (
    <Panel
      title="Treatment history"
      description="What the doctors wrote for this patient here or in the doctor app, newest first."
    >
      {plans.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : plans.error ? (
        <ErrorState error={plans.error} onRetry={() => void plans.refetch()} />
      ) : (
        <Tabs defaultValue="medicines">
          <TabsList className="flex h-auto w-full flex-wrap justify-start">
            <TabsTrigger value="medicines">
              <Pill />
              Medicines ({medicines.length})
            </TabsTrigger>
            <TabsTrigger value="blood">
              <FlaskConical />
              Blood work ({bloodWork.length})
            </TabsTrigger>
            <TabsTrigger value="imaging">
              <ScanLine />
              Imaging ({imaging.length})
            </TabsTrigger>
            {withPrescriptions ? (
              <TabsTrigger value="prescriptions">
                <FileHeart />
                Prescriptions
              </TabsTrigger>
            ) : null}
            <TabsTrigger value="plan">
              <NotebookPen />
              Plan of treatment ({written.length})
            </TabsTrigger>
            {canViewPrescriptions ? (
              <TabsTrigger value="followup">
                <CalendarClock />
                Follow up
              </TabsTrigger>
            ) : null}
          </TabsList>
          <TabsContent value="medicines" className="mt-4">
            {isDoctor ? (
              <AddBar label="Add medicines" onAdd={() => setSheet({ focus: 'medicines' })} />
            ) : null}
            <Timeline
              items={medicines}
              icon={Pill}
              emptyTitle="No medicines yet"
              emptyDescription="Medicines added by the doctor show here."
              render={(plan, index) => (
                <Entry
                  key={plan.id}
                  date={plan.date}
                  doctor={plan.doctor}
                  summary={plural(plan.medicines.length, 'medicine')}
                  badge={entryBadge(plan, 'medicines', 'medicines')}
                  defaultOpen={index === 0}
                  latest={index === 0}
                >
                  <ul className="list-disc space-y-1 pl-5 text-sm">
                    {plan.medicines.map((m, i) => (
                      <li key={`${m.name}-${i}`}>
                        <span className="font-medium">{m.name}</span>
                        {m.dose ? <span> — {m.dose}</span> : null}
                      </li>
                    ))}
                  </ul>
                </Entry>
              )}
            />
          </TabsContent>
          <TabsContent value="blood" className="mt-4">
            {isDoctor ? <AddBar label="Add blood tests" onAdd={() => setSheet({ focus: 'blood' })} /> : null}
            <Timeline
              items={bloodWork}
              icon={FlaskConical}
              emptyTitle="No blood work yet"
              emptyDescription="Blood tests added by the doctor show here."
              render={(plan, index) => (
                <Entry
                  key={plan.id}
                  date={plan.date}
                  doctor={plan.doctor}
                  summary={plural(plan.bloodWork.length, 'test')}
                  badge={entryBadge(plan, 'blood', 'blood work')}
                  defaultOpen={index === 0}
                  latest={index === 0}
                >
                  <ul className="list-disc space-y-1 pl-5 text-sm">
                    {plan.bloodWork.map((b, i) => (
                      <li key={`${b.name}-${i}`} className="font-medium">
                        {b.name}
                      </li>
                    ))}
                  </ul>
                </Entry>
              )}
            />
          </TabsContent>
          <TabsContent value="imaging" className="mt-4">
            <Timeline
              items={imaging}
              icon={ScanLine}
              emptyTitle="No imaging yet"
              emptyDescription="Imaging added by the doctor in the doctor app shows here."
              render={(plan, index) => (
                <Entry
                  key={plan.id}
                  date={plan.date}
                  doctor={plan.doctor}
                  summary={plural(plan.imaging.length, 'scan')}
                  badge={updatedBadge(plan)}
                  defaultOpen={index === 0}
                  latest={index === 0}
                >
                  <ul className="list-disc space-y-1 pl-5 text-sm">
                    {plan.imaging.map((item, i) => (
                      <li key={`${item.name}-${i}`} className="font-medium">
                        {item.name}
                      </li>
                    ))}
                  </ul>
                </Entry>
              )}
            />
          </TabsContent>
          {withPrescriptions ? (
            <TabsContent value="prescriptions" className="mt-4">
              <PrescriptionsTimeline patientId={patientId} />
            </TabsContent>
          ) : null}
          <TabsContent value="plan" className="mt-4">
            {isDoctor ? <AddBar label="Add plan" onAdd={() => setSheet({ focus: 'plan' })} /> : null}
            <Timeline
              items={written}
              icon={NotebookPen}
              emptyTitle="No plans of treatment yet"
              emptyDescription="Plans of treatment written by the doctor show here."
              render={(plan, index) => (
                <Entry
                  key={plan.id}
                  date={plan.date}
                  doctor={plan.doctor}
                  summary="Plan of treatment"
                  badge={entryBadge(plan, 'plan', 'plan of treatment')}
                  defaultOpen={index === 0}
                  latest={index === 0}
                >
                  <RichTextView value={plan.plan} />
                </Entry>
              )}
            />
          </TabsContent>
          {canViewPrescriptions ? (
            <TabsContent value="followup" className="mt-4">
              <FollowUpTab patientId={patientId} />
            </TabsContent>
          ) : null}
        </Tabs>
      )}
      {sheet ? (
        <PlanSheet
          patientId={patientId}
          focus={sheet.focus}
          existing={sheet.plan}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </Panel>
  );
}

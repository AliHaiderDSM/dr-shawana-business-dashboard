import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, CalendarPlus, Pencil, Plus, Trash2, UserMinus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { Combobox } from '@/components/shared/combobox';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { FieldRow, SelectField, TextField } from '@/components/shared/form-fields';
import { FormSheet } from '@/components/shared/form-sheet';
import { PageHeader } from '@/components/shared/page-header';
import { Panel } from '@/components/shared/panel';
import { DetailSkeleton } from '@/components/shared/skeletons';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { applyServerErrors, toastError } from '@/lib/api/errors';
import { isoDate } from '@/lib/format';
import { useBranchOptions } from '@redux/features/branches';
import { useAllBranchesDoctorOptions } from '@redux/features/doctors';
import {
  useAddVisitingDoctorMutation,
  useGetVisitingDoctorsQuery,
  useRemoveDoctorVisitMutation,
  useRemoveVisitingDoctorMutation,
  useSaveDoctorVisitMutation,
  type DoctorVisit,
  type VisitingDoctor,
} from '@redux/features/visiting-doctors';
import { CurrentStay, stayDates } from './visiting-doctor-chart';

const staySchema = z
  .object({
    branchId: z.string().min(1, 'Choose a branch'),
    from: z.string().min(1, 'Choose the first day'),
    to: z.string(),
  })
  .refine((v) => !v.to || v.to >= v.from, {
    path: ['to'],
    message: 'The last day cannot be before the first day',
  });

type StayValues = z.output<typeof staySchema>;

interface StayTarget {
  doctor: VisitingDoctor;
  visit?: DoctorVisit;
}

function StaySheet({ target, onClose }: { target: StayTarget; onClose: () => void }) {
  const { doctor, visit } = target;
  const branches = useBranchOptions(true);
  const [save, saveState] = useSaveDoctorVisitMutation();
  const form = useForm<StayValues>({
    resolver: zodResolver(staySchema),
    defaultValues: { branchId: visit?.branchId ?? '', from: visit?.from ?? isoDate(), to: visit?.to ?? '' },
  });

  const submit = form.handleSubmit((values) =>
    save({
      doctorId: doctor.id,
      visitId: visit?.id,
      body: { branchId: values.branchId, from: values.from, to: values.to || null },
    })
      .unwrap()
      .then(() => {
        toast.success(visit ? 'Stay updated' : 'Stay added');
        onClose();
      })
      .catch((error: unknown) => applyServerErrors(form, error)),
  );

  return (
    <Form {...form}>
      <FormSheet
        open
        onOpenChange={(open) => !open && onClose()}
        title={visit ? 'Change stay' : 'Add stay'}
        description={`Where ${doctor.name} sits on these dates. Physical appointments on these dates can be booked only in that branch; online ones from any branch.`}
        onSubmit={(event) => void submit(event)}
        submitting={saveState.isLoading}
      >
        <SelectField
          control={form.control}
          name="branchId"
          label="Branch"
          required
          placeholder="Choose a branch"
          options={(branches.data ?? [])
            .filter((b) => b.kind === 'branch')
            .map((b) => ({ value: b.id, label: b.name }))}
        />
        <FieldRow>
          <TextField control={form.control} name="from" label="First day" type="date" required />
          <TextField
            control={form.control}
            name="to"
            label="Last day"
            type="date"
            description="Leave empty for “until further notice”."
          />
        </FieldRow>
      </FormSheet>
    </Form>
  );
}

function AddDoctor({ existing }: { existing: VisitingDoctor[] }) {
  const doctors = useAllBranchesDoctorOptions();
  const [add, addState] = useAddVisitingDoctorMutation();
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const taken = new Set(existing.map((d) => d.id));
  return (
    <div className="flex w-full items-center gap-2 sm:w-auto">
      <Combobox
        className="w-full sm:w-72"
        value={doctorId}
        onChange={(value) => setDoctorId(value)}
        clearable
        placeholder="Choose a doctor to add"
        options={(doctors.data ?? [])
          .filter((d) => !taken.has(d.id))
          .map((d) => ({ value: d.id, label: d.name, hint: d.branchCode ?? '' }))}
      />
      <Button
        disabled={!doctorId || addState.isLoading}
        onClick={() => {
          if (!doctorId) return;
          void add(doctorId)
            .unwrap()
            .then(() => {
              setDoctorId(null);
              toast.success('The doctor now works in every branch. Add where they sit.');
            })
            .catch(toastError);
        }}
      >
        <Plus />
        Add
      </Button>
    </div>
  );
}

export function VisitingDoctorsPage() {
  const query = useGetVisitingDoctorsQuery();
  const [removeVisit] = useRemoveDoctorVisitMutation();
  const [removeDoctor] = useRemoveVisitingDoctorMutation();
  const [stay, setStay] = useState<StayTarget | null>(null);
  const [removingStay, setRemovingStay] = useState<Required<StayTarget> | null>(null);
  const [removingDoctor, setRemovingDoctor] = useState<VisitingDoctor | null>(null);
  const doctors = query.data ?? [];

  return (
    <>
      <PageHeader
        title="Visiting doctors"
        description="Doctors who belong to no single branch and sit in different cities. Their appointments and sales stay in the branch where they happen and are shown together here."
        actions={query.data ? <AddDoctor existing={doctors} /> : undefined}
      />
      {query.isLoading ? (
        <DetailSkeleton />
      ) : query.error ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : doctors.length === 0 ? (
        <Panel>
          <EmptyState
            title="No visiting doctors yet"
            description="Choose a doctor above to let them work in every branch with the same login."
          />
        </Panel>
      ) : (
        <div className="space-y-6">
          {doctors.map((doctor) => (
            <Panel
              key={doctor.id}
              title={
                <span className="flex flex-wrap items-center gap-3">
                  {doctor.name}
                  <CurrentStay visit={doctor.currentVisit} />
                </span>
              }
              description="On days with no stay, physical appointments can be booked in any branch."
              actions={
                <>
                  <Button variant="ghost" size="sm" onClick={() => setRemovingDoctor(doctor)}>
                    <UserMinus />
                    Remove
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setStay({ doctor })}>
                    <CalendarPlus />
                    Add stay
                  </Button>
                  <Button asChild size="sm">
                    <Link to={`/visiting-doctors/${doctor.id}`}>
                      Records
                      <ArrowRight />
                    </Link>
                  </Button>
                </>
              }
              bodyClassName="p-0"
            >
              {doctor.visits.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-muted-foreground">
                  No stay is scheduled. Add the branch and dates where {doctor.name} sits.
                </p>
              ) : (
                <ul className="divide-y">
                  {doctor.visits.map((visit) => (
                    <li key={visit.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">{visit.branchName}</div>
                        <div className="text-xs text-muted-foreground tabular-nums">{stayDates(visit)}</div>
                      </div>
                      {visit.id === doctor.currentVisit?.id ? (
                        <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-medium text-success-soft-foreground">
                          Now
                        </span>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label={`Change the stay at ${visit.branchName}`}
                        onClick={() => setStay({ doctor, visit })}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-destructive"
                        aria-label={`Remove the stay at ${visit.branchName}`}
                        onClick={() => setRemovingStay({ doctor, visit })}
                      >
                        <Trash2 />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          ))}
        </div>
      )}
      {stay ? (
        <StaySheet key={stay.visit?.id ?? stay.doctor.id} target={stay} onClose={() => setStay(null)} />
      ) : null}
      <ConfirmDialog
        open={Boolean(removingStay)}
        onOpenChange={(open) => !open && setRemovingStay(null)}
        title={`Remove the stay at ${removingStay?.visit.branchName ?? ''}?`}
        description="Appointments already booked stay as they are."
        confirmLabel="Remove"
        destructive
        onConfirm={async () => {
          if (!removingStay) return;
          await removeVisit({ doctorId: removingStay.doctor.id, visitId: removingStay.visit.id })
            .unwrap()
            .then(() => toast.success('Stay removed'))
            .catch(toastError);
        }}
      />
      <ConfirmDialog
        open={Boolean(removingDoctor)}
        onOpenChange={(open) => !open && setRemovingDoctor(null)}
        title={`Remove ${removingDoctor?.name ?? ''} from visiting doctors?`}
        description={`They will work only in ${removingDoctor?.homeBranch ?? 'their own branch'} again and earn commission as before. Their appointments and sales in other branches are kept.`}
        confirmLabel="Remove"
        destructive
        onConfirm={async () => {
          if (!removingDoctor) return;
          await removeDoctor(removingDoctor.id)
            .unwrap()
            .then(() => toast.success('Removed from visiting doctors'))
            .catch(toastError);
        }}
      />
    </>
  );
}

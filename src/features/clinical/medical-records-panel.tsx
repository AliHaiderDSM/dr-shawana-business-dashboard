import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, FilePlus2, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { AttachmentList } from '@/components/shared/attachment-list';
import { ChoiceField } from '@/components/shared/choice-field';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { FilePicker } from '@/components/shared/file-upload';
import { TextField, TextareaField } from '@/components/shared/form-fields';
import { FormSheet } from '@/components/shared/form-sheet';
import { Panel } from '@/components/shared/panel';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Form, FormItem, FormLabel } from '@/components/ui/form';
import { Skeleton } from '@/components/ui/skeleton';
import { patientRecordFileUrl } from '@redux/features/patients';
import { applyServerErrors, toastError } from '@/lib/api/errors';
import { formatDate, isoDate } from '@/lib/format';
import { optionalText } from '@/lib/validation';
import {
  useAddMedicalRecordFilesMutation,
  useCreateMedicalRecordMutation,
  useMedicalRecords,
  useRemoveMedicalRecordFileMutation,
  useRemoveMedicalRecordMutation,
  type PatientMedicalRecord,
} from '@redux/features/clinical';
import { RECORD_TYPE_LABELS } from './constants';
import { useAutoScan } from './auto-scan';
import { READABLE_RECORD_TYPES, useReportSelection } from './report-selection';

const schema = z.object({
  type: z.enum(['medical_record', 'imaging']),
  date: z.string().min(1, 'Choose a date'),
  note: optionalText(20000),
});

type Values = z.input<typeof schema>;

const RECORD_GROUPS = [
  {
    type: 'medical_record',
    title: RECORD_TYPE_LABELS.medical_record,
    hint: 'Blood test values from these reports go to the Blood work table and chart.',
    empty: 'No blood or lab reports yet.',
  },
  {
    type: 'imaging',
    title: RECORD_TYPE_LABELS.imaging,
    hint: 'Scans are kept here only; they do not feed the blood work chart.',
    empty: 'No ultrasound or X-ray files yet.',
  },
] as const;

function RecordSheet({
  patientId,
  appointmentId,
  open,
  onOpenChange,
}: {
  patientId: string;
  appointmentId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [createRecord, create] = useCreateMedicalRecordMutation();
  const autoScan = useAutoScan(patientId);
  const [files, setFiles] = useState<File[]>([]);
  const form = useForm<Values, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { type: 'medical_record', date: isoDate(), note: null },
  });

  const submit = form.handleSubmit((values) => {
    if (files.length === 0 && !values.note) {
      toast.error('Add at least one file or a note');
      return;
    }
    void createRecord({ patientId, body: { ...values, appointmentId: appointmentId ?? null }, files })
      .unwrap()
      .then((record) => {
        toast.success('Record saved');
        setFiles([]);
        form.reset();
        onOpenChange(false);
        void autoScan(record);
      })
      .catch((error) => applyServerErrors(form, error));
  });

  return (
    <Form {...form}>
      <FormSheet
        open={open}
        onOpenChange={onOpenChange}
        title="Upload medical record"
        description="Reports and scans are private. They open through a short-lived link."
        onSubmit={submit}
        submitting={create.isLoading}
        submitLabel="Save record"
      >
        <ChoiceField
          control={form.control}
          name="type"
          label="Record type"
          options={[
            { value: 'medical_record', label: RECORD_TYPE_LABELS.medical_record },
            { value: 'imaging', label: RECORD_TYPE_LABELS.imaging },
          ]}
        />
        <TextField control={form.control} name="date" label="Date" type="date" required />
        <FormItem>
          <FormLabel>Files</FormLabel>
          <FilePicker files={files} onChange={setFiles} maxFiles={5} />
        </FormItem>
        <TextareaField control={form.control} name="note" label="Additional notes" rows={3} />
      </FormSheet>
    </Form>
  );
}

function RecordCard({
  patientId,
  record,
  canEdit,
}: {
  patientId: string;
  record: PatientMedicalRecord;
  canEdit: boolean;
}) {
  const [addRecordFiles, addFiles] = useAddMedicalRecordFilesMutation();
  const autoScan = useAutoScan(patientId);
  const [removeFile] = useRemoveMedicalRecordFileMutation();
  const [files, setFiles] = useState<File[]>([]);
  const [adding, setAdding] = useState(false);
  const selection = useReportSelection();
  const selectable = canEdit && record.type !== 'imaging' && selection;
  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <StatusBadge tone={record.type === 'imaging' ? 'info' : 'primary'} dot={false}>
          {RECORD_TYPE_LABELS[record.type]}
        </StatusBadge>
        <span className="font-medium">{formatDate(record.date)}</span>
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Building2 className="size-3.5" />
          {record.branch.name}
          {record.ownBranch ? '' : ' · view only'}
        </span>
        {record.appointmentId ? (
          <span className="text-xs text-muted-foreground">· from an appointment</span>
        ) : null}
        {record.uploadedByPatient ? (
          <StatusBadge tone="info" dot={false}>
            From patient app
          </StatusBadge>
        ) : null}
      </div>
      {record.note ? (
        <p className="text-sm whitespace-pre-wrap text-muted-foreground">{record.note}</p>
      ) : null}
      <AttachmentList
        files={record.files}
        getUrl={(file) => patientRecordFileUrl(patientId, file.id)}
        selected={selectable ? selection.selected : undefined}
        onSelect={selectable ? (file, checked) => selection.toggle(file.id, checked) : undefined}
        canSelect={(file) => READABLE_RECORD_TYPES.includes(file.contentType)}
        onRemove={
          canEdit
            ? (file) =>
                removeFile({ patientId, recordId: record.id, fileId: file.id })
                  .unwrap()
                  .then(() => {
                    selection?.toggle(file.id, false);
                    toast.success('File removed');
                  })
            : undefined
        }
      />
      {canEdit ? (
        adding ? (
          <div className="space-y-2">
            <FilePicker files={files} onChange={setFiles} maxFiles={5} />
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={files.length === 0 || addFiles.isLoading}
                onClick={() =>
                  addRecordFiles({ patientId, recordId: record.id, files })
                    .unwrap()
                    .then((updated) => {
                      toast.success('Files added');
                      setFiles([]);
                      setAdding(false);
                      const before = new Set(record.files.map((f) => f.id));
                      const added = updated.files.filter((f) => !before.has(f.id)).map((f) => f.id);
                      if (added.length) void autoScan(updated, added);
                    })
                    .catch(toastError)
                }
              >
                <Upload />
                Upload
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button size="sm" variant="ghost" className="-ml-2" onClick={() => setAdding(true)}>
            <FilePlus2 />
            Add files
          </Button>
        )
      ) : null}
    </div>
  );
}

export function MedicalRecordsPanel({
  patientId,
  appointmentId,
  canEdit,
}: {
  patientId: string;
  appointmentId?: string;
  canEdit: boolean;
}) {
  const records = useMedicalRecords(patientId);
  const [remove] = useRemoveMedicalRecordMutation();
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState<PatientMedicalRecord | null>(null);
  const selection = useReportSelection();
  const chosen = canEdit ? (selection?.selected.length ?? 0) : 0;

  return (
    <Panel
      title="Medical records"
      description="From every branch, newest first. Only the branch that holds a record can change it."
      actions={
        canEdit ? (
          <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
            <Upload />
            Upload
          </Button>
        ) : null
      }
    >
      {chosen > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary-soft/40 px-3 py-2 text-sm">
          <Sparkles className="size-4 text-primary" />
          <span className="flex-1">
            {chosen} report{chosen === 1 ? '' : 's'} selected. Click <strong>Read report (AI)</strong> under
            Blood work to read {chosen === 1 ? 'it' : 'them'}.
          </span>
          <Button size="sm" variant="ghost" onClick={selection?.clear}>
            <X />
            Clear
          </Button>
        </div>
      ) : null}
      {records.isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        <div className="space-y-6">
          {RECORD_GROUPS.map((group) => {
            const items = (records.data ?? []).filter((r) => r.type === group.type);
            return (
              <section key={group.type} className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-2">
                  <h4 className="text-sm font-semibold">
                    {group.title} <span className="font-normal text-muted-foreground">({items.length})</span>
                  </h4>
                  <p className="text-xs text-muted-foreground">{group.hint}</p>
                </div>
                {items.length === 0 ? (
                  <p className="py-2 text-sm text-muted-foreground">{group.empty}</p>
                ) : (
                  <div className="grid gap-3 lg:grid-cols-2">
                    {items.map((record) => (
                      <div key={record.id} className="relative">
                        <RecordCard
                          patientId={patientId}
                          record={record}
                          canEdit={canEdit && record.ownBranch}
                        />
                        {canEdit && record.ownBranch ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="absolute top-2 right-2 size-8 text-muted-foreground hover:text-destructive"
                            aria-label="Delete record"
                            onClick={() => setRemoving(record)}
                          >
                            <Trash2 />
                          </Button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
      {canEdit ? (
        <RecordSheet patientId={patientId} appointmentId={appointmentId} open={open} onOpenChange={setOpen} />
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Delete this record?"
        description="The record and its files are hidden from the patient history."
        confirmLabel="Delete"
        destructive
        onConfirm={() =>
          removing
            ? remove({ patientId, recordId: removing.id })
                .unwrap()
                .then(() => toast.success('Record deleted'))
                .catch(toastError)
            : undefined
        }
      />
    </Panel>
  );
}

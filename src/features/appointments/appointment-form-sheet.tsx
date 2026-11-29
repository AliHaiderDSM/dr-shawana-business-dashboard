import { zodResolver } from '@hookform/resolvers/zod';
import { useIdempotencyKey } from '@/lib/api/idempotency';
import { Pencil, Plus, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { ChoiceField } from '@/components/shared/choice-field';
import { Combobox } from '@/components/shared/combobox';
import { FilePicker } from '@/components/shared/file-upload';
import {
  FieldRow,
  FormSection,
  MoneyField,
  SelectField,
  SwitchField,
  TextField,
} from '@/components/shared/form-fields';
import { FormSheet } from '@/components/shared/form-sheet';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { branchStore } from '@/lib/auth/session';
import { baseApi } from '@redux/api/baseApi';
import { useAppDispatch } from '@redux/hooks';
import { doctorsApi, useMyDoctorProfile } from '@redux/features/doctors';
import { usePatientSearch } from '@redux/features/patients';
import {
  patientDefaults,
  PatientFields,
  patientFieldsSchema,
  type PatientFieldValues,
  toPatientInput,
} from '@/features/patients/patient-fields';
import { applyServerErrors } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDate, formatMoney, isoDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { optionalText, timeString } from '@/lib/validation';
import {
  appointmentsApi,
  useBookAppointmentMutation,
  useGetAppointmentListQuery,
  useGetBookingBranchesQuery,
  useSaveAppointmentPaymentMutation,
  type Appointment,
  type AppointmentPayment,
  type AppointmentInput,
} from '@redux/features/appointments';
import { appointmentNumber, METHOD_LABELS, MODE_LABELS, VISIT_LABELS } from './constants';
import { DoctorSlots } from './doctor-slots';
import { PaymentSheet } from './payment-sheet';
import {
  emptyPayment,
  PaymentFields,
  paymentSchema,
  ReceivingAccountsNotice,
  toPaymentBody,
} from './payment-fields';
import { useReceivingAccounts } from '@redux/features/appointments';

const schema = z
  .object({
    patientMode: z.enum(['existing', 'new']),
    patientId: z.string(),
    patient: z.custom<PatientFieldValues>(),
    doctorId: z.string().min(1, 'Choose a doctor'),
    date: z.string().min(1, 'Choose a date'),
    timeFrom: timeString('Time from'),
    timeTo: timeString('Time to'),
    mode: z.enum(['online', 'physical']),
    visitType: z.enum(['new', 'followup']),
    issues: optionalText(20000),
    fee: z
      .string()
      .trim()
      .regex(/^(\d{1,10}(\.\d{1,2})?)?$/, 'Use an amount'),
    recordNote: optionalText(20000),
    payments: z.array(paymentSchema).max(10),
    isRepeat: z.boolean(),
    repeatOfId: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.timeFrom && v.timeTo && v.timeTo <= v.timeFrom)
      ctx.addIssue({ code: 'custom', path: ['timeTo'], message: 'Time to must be after time from' });
    if (v.isRepeat && v.patientMode === 'existing' && !v.repeatOfId)
      ctx.addIssue({ code: 'custom', path: ['repeatOfId'], message: 'Choose the appointment to repeat' });
    if (v.patientMode === 'existing') {
      if (!v.patientId) ctx.addIssue({ code: 'custom', path: ['patientId'], message: 'Choose a patient' });
      return;
    }
    const patient = patientFieldsSchema.safeParse(v.patient);
    if (!patient.success)
      for (const issue of patient.error.issues)
        ctx.addIssue({
          code: 'custom',
          path: ['patient', ...issue.path.map(String)],
          message: issue.message,
        });
  });

type Values = z.input<typeof schema>;

export interface BookingDefaults {
  patientId?: string;
  patientName?: string;
  doctorId?: string;
  date?: string;
  repeatOf?: { id: string; label: string };
}

interface AppointmentFormSheetProps {
  appointment?: Appointment | null;
  defaults?: BookingDefaults;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchName?: string;
}

const OWN_BRANCH = 'own';

function addMinutes(time: string, minutes: number) {
  const [h = 0, m = 0] = time.split(':').map(Number);
  const total = Math.min(h * 60 + m + minutes, 23 * 60 + 59);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function AppointmentFormSheet({
  appointment,
  defaults,
  open,
  onOpenChange,
  branchName,
}: AppointmentFormSheetProps) {
  const navigate = useNavigate();
  const { me, can } = useAuth();
  const isDoctor = me?.role === 'doctor';
  const editing = Boolean(appointment);
  const [book, bookState] = useBookAppointmentMutation();
  const submitKey = useIdempotencyKey();
  const [update, updateState] = appointmentsApi.useSave();
  const doctors = doctorsApi.useOptions({}, open);
  const myDoctor = useMyDoctorProfile(open && isDoctor);
  const canPay = can('appointmentPayments.create');
  const canEditPayment = can('appointmentPayments.update');
  const [savePayment, savePaymentState] = useSaveAppointmentPaymentMutation();
  const detail = appointmentsApi.useDetail(open && editing ? appointment?.id : undefined);
  const existingPayments = detail.data?.payments ?? [];
  const alreadyPaid = existingPayments.reduce((sum, p) => sum + Number(p.amount), 0);
  const [editingPayment, setEditingPayment] = useState<AppointmentPayment | null>(null);
  const accounts = useReceivingAccounts(open && canPay);
  const [patientSearch, setPatientSearch] = useState('');
  const patients = usePatientSearch(patientSearch, open);
  const [patientLabel, setPatientLabel] = useState<string | null>(
    appointment
      ? `${appointment.patient?.name ?? ''} · ${appointment.patient?.phone ?? ''}`
      : (defaults?.patientName ?? null),
  );
  const [recordFiles, setRecordFiles] = useState<File[]>([]);
  const dispatch = useAppDispatch();
  const canBookElsewhere = Boolean(me?.profile.canBookAllBranches) && !editing;
  const bookingBranches = useGetBookingBranchesQuery(undefined, { skip: !open || !canBookElsewhere });
  const [bookingBranchId, setBookingBranchId] = useState(() => branchStore.bookingBranch() ?? OWN_BRANCH);

  const form = useForm<Values, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    values: {
      patientMode: 'existing',
      patientId: appointment?.patientId ?? defaults?.patientId ?? '',
      patient: patientDefaults(),
      doctorId: appointment?.doctorId ?? defaults?.doctorId ?? myDoctor.data?.id ?? '',
      date: appointment?.date ?? defaults?.date ?? isoDate(),
      timeFrom: appointment?.timeFrom.slice(0, 5) ?? '',
      timeTo: appointment?.timeTo.slice(0, 5) ?? '',
      mode: appointment?.mode ?? 'physical',
      visitType: appointment?.visitType ?? 'new',
      issues: appointment?.issues ?? null,
      fee: appointment ? String(Number(appointment.fee)) : '',
      recordNote: null,
      payments: [],
      isRepeat: Boolean(defaults?.repeatOf),
      repeatOfId: defaults?.repeatOf?.id ?? '',
    },
    resetOptions: { keepDirtyValues: true },
  });
  const payments = useFieldArray({ control: form.control, name: 'payments' });

  const chooseBranch = (value: string) => {
    setBookingBranchId(value);
    if (!branchStore.setBookingBranch(value === OWN_BRANCH ? null : value)) return;
    dispatch(baseApi.util.invalidateTags(['doctors', 'account-sheets']));
    form.setValue('doctorId', '');
    form.setValue('timeFrom', '');
    form.setValue('timeTo', '');
    form.setValue('fee', '');
    payments.replace([]);
  };

  const handleOpenChange = (value: boolean) => {
    if (!value && canBookElsewhere && branchStore.setBookingBranch(null))
      dispatch(baseApi.util.invalidateTags(['doctors', 'account-sheets', 'appointments']));
    onOpenChange(value);
  };

  const chosenBranchName =
    branchName ??
    (bookingBranchId === OWN_BRANCH
      ? undefined
      : (bookingBranches.data ?? []).find((b) => b.id === bookingBranchId)?.name);
  const [patientMode, doctorId, date, timeFrom, chosenPatientId, isRepeatValue] = useWatch({
    control: form.control,
    name: ['patientMode', 'doctorId', 'date', 'timeFrom', 'patientId', 'isRepeat'],
  });
  const repeatVisit = editing
    ? Boolean(appointment?.repeatNo)
    : Boolean(isRepeatValue) && patientMode === 'existing';
  const repeatChoices = useGetAppointmentListQuery(
    { patientId: chosenPatientId, status: 'completed', repeat: 'false', pageSize: 50, sort: '-date' },
    { skip: !open || editing || !isRepeatValue || patientMode !== 'existing' || !chosenPatientId },
  );
  const repeatOptions = [
    ...(defaults?.repeatOf && !(repeatChoices.data?.data ?? []).some((a) => a.id === defaults.repeatOf?.id)
      ? [{ value: defaults.repeatOf.id, label: defaults.repeatOf.label }]
      : []),
    ...(repeatChoices.data?.data ?? []).map((a) => ({
      value: a.id,
      label: `APP#${appointmentNumber(a)} · ${formatDate(a.date)} · ${a.doctor?.name ?? ''}`,
    })),
  ];
  const doctorFee = doctors.data?.find((d) => d.id === doctorId)?.consultationFee ?? '';
  const [feeValue, paymentValues] = useWatch({ control: form.control, name: ['fee', 'payments'] });
  const totalFee = Number(feeValue || doctorFee || 0);
  const paidNow = alreadyPaid + (paymentValues ?? []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const submit = form.handleSubmit((values) => {
    const visit = {
      doctorId: values.doctorId,
      date: values.date,
      timeFrom: values.timeFrom,
      timeTo: values.timeTo,
      mode: values.mode,
      visitType: repeatVisit ? ('followup' as const) : values.visitType,
      issues: values.issues,
      ...(values.fee && !repeatVisit ? { fee: values.fee } : {}),
    };
    if (appointment) {
      void update({ id: appointment.id, body: { ...visit, patientId: values.patientId } })
        .unwrap()
        .then(async () => {
          for (const [index, payment] of values.payments.entries()) {
            try {
              await savePayment({
                appointmentId: appointment.id,
                body: toPaymentBody(payment),
                proof: payment.proofs[0] ?? null,
                idempotencyKey: `${submitKey.key}-${index}`,
              }).unwrap();
            } catch (error) {
              payments.remove(Array.from({ length: index }, (_, i) => i));
              throw error;
            }
          }
          submitKey.renew();
          toast.success(values.payments.length ? 'Appointment and payments saved' : 'Appointment updated');
          payments.replace([]);
          handleOpenChange(false);
        })
        .catch((error) => applyServerErrors(form, error));
      return;
    }
    const proofs: File[] = [];
    const body: AppointmentInput = {
      ...visit,
      ...(values.patientMode === 'existing'
        ? { patientId: values.patientId }
        : { patient: toPatientInput(patientFieldsSchema.parse(values.patient)) }),
      ...(values.recordNote || recordFiles.length ? { medicalRecord: { note: values.recordNote } } : {}),
      ...(repeatVisit && values.patientMode === 'existing' ? { repeatOfId: values.repeatOfId } : {}),
      payments: (repeatVisit ? [] : values.payments).map((payment) => {
        const proof = payment.proofs[0];
        const proofIndex = proof ? proofs.push(proof) - 1 : undefined;
        return { ...toPaymentBody(payment), ...(proofIndex === undefined ? {} : { proofIndex }) };
      }),
    };
    void book({ body, medicalRecordFiles: recordFiles, paymentProofs: proofs, idempotencyKey: submitKey.key })
      .unwrap()
      .then((created) => {
        submitKey.renew();
        toast.success(`Appointment #${appointmentNumber(created)} booked`, {
          action: { label: 'Print slip', onClick: () => void navigate(`/print/appointment/${created.id}`) },
        });
        setRecordFiles([]);
        form.reset();
        handleOpenChange(false);
      })
      .catch((error) => applyServerErrors(form, error));
  });

  return (
    <Form {...form}>
      <FormSheet
        open={open}
        onOpenChange={handleOpenChange}
        title={
          editing
            ? `Edit appointment #${appointment ? appointmentNumber(appointment) : ''}`
            : repeatVisit
              ? 'Book repeat visit'
              : 'Book appointment'
        }
        description={
          chosenBranchName
            ? `For ${chosenBranchName}: its doctors, time slots and account sheets.`
            : 'Patient, doctor and time first, then payments, as in posSoft.'
        }
        onSubmit={submit}
        submitting={bookState.isLoading || updateState.isLoading || savePaymentState.isLoading}
        submitLabel={editing ? 'Save changes' : 'Book appointment'}
        size="lg"
      >
        {canBookElsewhere ? (
          <FormSection title="Branch">
            <div className="space-y-2">
              <Label htmlFor="booking-branch">Book for</Label>
              <Select value={bookingBranchId} onValueChange={chooseBranch}>
                <SelectTrigger id="booking-branch" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={OWN_BRANCH}>{me?.branch?.name ?? 'My branch'} (my branch)</SelectItem>
                  {(bookingBranches.data ?? []).map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.code} · {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                The appointment shows in this branch, with its doctors and account sheets.
              </p>
            </div>
          </FormSection>
        ) : null}

        <FormSection title="Patient">
          {patientMode === 'existing' ? (
            <FormField
              control={form.control}
              name="patientId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Patient<span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Combobox
                      value={field.value}
                      onChange={(value, option) => {
                        field.onChange(value ?? '');
                        setPatientLabel(option ? `${option.label} · ${option.hint ?? ''}` : null);
                      }}
                      selectedLabel={patientLabel}
                      onSearchChange={setPatientSearch}
                      loading={patients.isFetching && !patients.data}
                      placeholder="Search by phone or name"
                      listClassName="max-h-52"
                      searchPlaceholder="Phone or name…"
                      emptyText="No patient found. Add a new one."
                      options={(patients.data ?? []).map((p) => ({
                        value: p.id,
                        label: p.name,
                        hint: `${p.phone} · ${p.city}`,
                      }))}
                      footer={
                        editing || !can('patients.create')
                          ? undefined
                          : (close) => (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="w-full justify-start"
                                onClick={() => {
                                  close();
                                  form.setValue('patientMode', 'new');
                                  if (/\d{4,}/.test(patientSearch))
                                    form.setValue('patient.phone', patientSearch.trim());
                                  else if (patientSearch.trim())
                                    form.setValue('patient.name', patientSearch.trim());
                                }}
                              >
                                <UserPlus />
                                Add a new patient
                              </Button>
                            )
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : (
            <div className="space-y-4 rounded-lg border p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">New patient</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => form.setValue('patientMode', 'existing')}
                >
                  <X />
                  Pick existing instead
                </Button>
              </div>
              <PatientFields
                prefix="patient."
                onUseExisting={(existing) => {
                  form.setValue('patientMode', 'existing');
                  form.setValue('patientId', existing.id);
                  setPatientLabel(`${existing.name} · ${existing.phone}`);
                }}
              />
            </div>
          )}
          {!editing && patientMode === 'existing' ? (
            <SwitchField
              control={form.control}
              name="isRepeat"
              label="Repeat visit"
              description="The patient comes back after a completed appointment, for example to show reports. It gets the same number with .1, .2 and has no fee."
            />
          ) : null}
          {!editing && patientMode === 'existing' && isRepeatValue ? (
            <SelectField
              control={form.control}
              name="repeatOfId"
              label="Repeat of"
              required
              disabled={!chosenPatientId}
              placeholder={
                !chosenPatientId
                  ? 'Choose the patient first'
                  : repeatChoices.isFetching
                    ? 'Loading…'
                    : repeatOptions.length
                      ? 'Choose a completed appointment'
                      : 'No completed appointment of this patient'
              }
              options={repeatOptions}
            />
          ) : null}
          {editing && appointment?.repeatNo ? (
            <p className="rounded-lg border bg-muted/40 px-4 py-2.5 text-sm text-muted-foreground">
              Repeat visit of APP#{appointment.appointmentNo}. It has no fee.
            </p>
          ) : null}
        </FormSection>

        <FormSection title="Visit">
          <FieldRow>
            <SelectField
              control={form.control}
              name="doctorId"
              label="Doctor"
              required
              disabled={isDoctor}
              placeholder="Choose a doctor"
              options={(doctors.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
            />
            <TextField control={form.control} name="date" label="Date" type="date" required />
          </FieldRow>
          <DoctorSlots doctorId={doctorId || null} date={date} excludeId={appointment?.id} />
          <FieldRow>
            <FormField
              control={form.control}
              name="timeFrom"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Time from<span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="time"
                      {...field}
                      onChange={(e) => {
                        field.onChange(e.target.value);
                        if (e.target.value && !form.getValues('timeTo'))
                          form.setValue('timeTo', addMinutes(e.target.value, 30));
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="timeTo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Time to<span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input type="time" min={timeFrom || undefined} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </FieldRow>
          <FieldRow>
            <ChoiceField
              control={form.control}
              name="mode"
              label="Online / physical"
              options={(['physical', 'online'] as const).map((m) => ({ value: m, label: MODE_LABELS[m] }))}
            />
            {repeatVisit ? null : (
              <ChoiceField
                control={form.control}
                name="visitType"
                label="Type"
                options={(['new', 'followup'] as const).map((v) => ({ value: v, label: VISIT_LABELS[v] }))}
              />
            )}
          </FieldRow>
          {repeatVisit ? null : (
            <MoneyField
              control={form.control}
              name="fee"
              label="Appointment fee"
              placeholder={doctorFee ? String(Number(doctorFee)) : '0'}
              description={
                doctorFee
                  ? `Leave empty for the doctor's fee (${formatMoney(doctorFee)}).`
                  : 'The total to be paid for this visit.'
              }
            />
          )}
        </FormSection>

        {canPay && !repeatVisit ? (
          <FormSection title="Payments" description="Add one line per payment received.">
            <ReceivingAccountsNotice error={accounts.error} />
            {existingPayments.map((payment) => (
              <div
                key={payment.id}
                className="flex items-center justify-between gap-3 rounded-lg border bg-muted/30 px-4 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-medium tabular-nums">
                    {formatMoney(payment.amount)} · {METHOD_LABELS[payment.method]}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {formatDate(payment.date)}
                    {payment.accountSheet ? ` · ${payment.accountSheet.accountName}` : ''}
                    {payment.senderBank ? ` · ${payment.senderBank}` : ''}
                  </div>
                </div>
                {canEditPayment ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setEditingPayment(payment)}>
                    <Pencil />
                    Edit
                  </Button>
                ) : null}
              </div>
            ))}
            {payments.fields.map((field, index) => (
              <div key={field.id} className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">
                    {editing ? 'New payment' : 'Payment'} {index + 1}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground"
                    aria-label="Remove payment"
                    onClick={() => payments.remove(index)}
                  >
                    <X />
                  </Button>
                </div>
                <PaymentFields prefix={`payments.${index}.`} accounts={accounts.data ?? []} />
              </div>
            ))}
            {editing ? (
              <div className="grid grid-cols-3 gap-3 rounded-lg border bg-muted/40 px-4 py-3 text-sm">
                <div>
                  <div className="text-xs text-muted-foreground">Fee</div>
                  <div className="font-semibold tabular-nums">{formatMoney(totalFee)}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Received</div>
                  <div className="font-semibold tabular-nums">{formatMoney(paidNow)}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Remaining</div>
                  <div
                    className={cn(
                      'font-semibold tabular-nums',
                      totalFee - paidNow > 0 ? 'text-destructive' : 'text-success',
                    )}
                  >
                    {formatMoney(Math.max(totalFee - paidNow, 0))}
                  </div>
                </div>
              </div>
            ) : null}
            {accounts.data ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={payments.fields.length >= 10}
                onClick={() =>
                  payments.append(
                    emptyPayment(
                      payments.fields.length === 0
                        ? String(Math.max(totalFee - paidNow, 0) || (editing ? '' : feeValue || doctorFee))
                        : '',
                    ),
                  )
                }
              >
                <Plus />
                Add payment
              </Button>
            ) : null}
          </FormSection>
        ) : null}

        {editing ? null : (
          <FormSection title="Medical record" description="Optional reports the patient brought.">
            <FilePicker files={recordFiles} onChange={setRecordFiles} />
          </FormSection>
        )}
      </FormSheet>
      {appointment && editingPayment ? (
        <PaymentSheet
          appointmentId={appointment.id}
          payment={editingPayment}
          open
          onOpenChange={(value) => !value && setEditingPayment(null)}
        />
      ) : null}
    </Form>
  );
}

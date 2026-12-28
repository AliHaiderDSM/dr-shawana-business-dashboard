import { zodResolver } from '@hookform/resolvers/zod';
import { useIdempotencyKey } from '@/lib/api/idempotency';
import { Pencil, Plus, Trash2, UserPlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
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
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { FormSheet } from '@/components/shared/form-sheet';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { branchStore } from '@/lib/auth/session';
import { baseApi } from '@redux/api/baseApi';
import { useAppDispatch } from '@redux/hooks';
import { clearApiCacheKeepingMe } from '@redux/features/auth';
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
  useGetBookingDoctorsQuery,
  useGetBranchAccountsQuery,
  useRemoveAppointmentPaymentMutation,
  useSaveAppointmentPaymentMutation,
  type Appointment,
  type AppointmentPayment,
  type AppointmentInput,
  type AppointmentUpdate,
  type BranchAccount,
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
import { useAskDiscountMutation, useDiscountRequests } from '@redux/features/discount-requests';
import { approvedDiscountLimit, DiscountApproval } from '@/features/sales/discount-approval';
import { toastError } from '@/lib/api/errors';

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
    discount: z
      .string()
      .trim()
      .regex(/^(\d{1,10}(\.\d{1,2})?)?$/, 'Use an amount'),
    discountRequestId: z.string(),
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
const FREE_DISCOUNT_PERCENT = 5;

function addMinutes(time: string, minutes: number) {
  const [h = 0, m = 0] = time.split(':').map(Number);
  const total = Math.min(h * 60 + m + minutes, 23 * 60 + 59);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function AccountMapRow({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: BranchAccount[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5 rounded-lg border p-3">
      <div className="text-sm font-medium tabular-nums">{label}</div>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Choose account" />
        </SelectTrigger>
        <SelectContent>
          {options.map((account) => (
            <SelectItem key={account.id} value={account.id}>
              {account.accountName}
              {account.bankName ? ` · ${account.bankName}` : ''}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function AppointmentFormSheet({
  appointment,
  defaults,
  open,
  onOpenChange,
  branchName,
}: AppointmentFormSheetProps) {
  const navigate = useNavigate();
  const { me, can, isSuperAdmin } = useAuth();
  const [askDiscount, askDiscountState] = useAskDiscountMutation();
  const isDoctor = me?.role === 'doctor';
  const editing = Boolean(appointment);
  const [book, bookState] = useBookAppointmentMutation();
  const submitKey = useIdempotencyKey();
  const [update, updateState] = appointmentsApi.useSave();
  const doctors = doctorsApi.useOptions({}, open);
  const myDoctor = useMyDoctorProfile(open && isDoctor);
  const canPay = can('appointmentPayments.create');
  const canEditPayment = can('appointmentPayments.update');
  const canRemovePayment = can('appointmentPayments.delete');
  const [removePayment] = useRemoveAppointmentPaymentMutation();
  const [removingPayment, setRemovingPayment] = useState<AppointmentPayment | null>(null);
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
  const canShift = editing && Boolean(me?.profile.canBookAllBranches) && !isDoctor;
  const bookingBranches = useGetBookingBranchesQuery(undefined, {
    skip: !open || (!canBookElsewhere && !canShift),
  });
  const [bookingBranchId, setBookingBranchId] = useState(() => branchStore.bookingBranch() ?? OWN_BRANCH);
  const [shiftBranchId, setShiftBranchId] = useState(OWN_BRANCH);
  const shifting = canShift && shiftBranchId !== OWN_BRANCH;
  const shiftDoctors = useGetBookingDoctorsQuery(undefined, { skip: !open || !shifting });
  const shiftAccounts = useGetBranchAccountsQuery(shiftBranchId, { skip: !shifting });
  const [accountMap, setAccountMap] = useState<Record<string, string>>({});
  const existingRefunds = detail.data?.refunds ?? [];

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
      discount:
        appointment && Number(appointment.discountAmount) > 0
          ? String(Number(appointment.discountAmount))
          : '',
      discountRequestId: '',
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

  const chooseShiftBranch = (value: string) => {
    setShiftBranchId(value);
    setAccountMap({});
    payments.replace([]);
    form.setValue('doctorId', value === OWN_BRANCH ? (appointment?.doctorId ?? '') : '');
  };

  const paymentAccounts = shifting ? shiftAccounts.data : accounts.data;

  const accountsFor = (method: string) =>
    (shiftAccounts.data ?? []).filter((a) => (method === 'cash' ? a.type === 'cash' : a.type === 'bank'));

  const handleOpenChange = (value: boolean) => {
    if (!value) {
      setShiftBranchId(OWN_BRANCH);
      setAccountMap({});
    }
    if (!value && canBookElsewhere && branchStore.setBookingBranch(null))
      dispatch(baseApi.util.invalidateTags(['doctors', 'account-sheets', 'appointments']));
    onOpenChange(value);
  };

  const chosenBranchName =
    branchName ??
    (bookingBranchId === OWN_BRANCH
      ? undefined
      : (bookingBranches.data ?? []).find((b) => b.id === bookingBranchId)?.name);
  const [patientMode, doctorId, date, timeFrom, chosenPatientId, isRepeatValue, visitTypeValue] = useWatch({
    control: form.control,
    name: ['patientMode', 'doctorId', 'date', 'timeFrom', 'patientId', 'isRepeat', 'visitType'],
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
  const doctorFee =
    (shifting ? shiftDoctors.data : doctors.data)?.find((d) => d.id === doctorId)?.consultationFee ?? '';
  const stay = shifting
    ? undefined
    : doctors.data
        ?.find((d) => d.id === doctorId)
        ?.visits.find((v) => v.from <= date && (!v.to || v.to >= date));
  const doctorOptions = shifting
    ? (shiftDoctors.data ?? [])
        .filter((d) => d.branchId === shiftBranchId || d.visiting)
        .map((d) => ({ value: d.id, label: d.name }))
    : (doctors.data ?? []).map((d) => ({ value: d.id, label: d.name }));
  const [feeValue, paymentValues] = useWatch({ control: form.control, name: ['fee', 'payments'] });
  const totalFee = Number(feeValue || doctorFee || 0);
  const paidNow = alreadyPaid + (paymentValues ?? []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const [discountValue, discountRequestId] = useWatch({
    control: form.control,
    name: ['discount', 'discountRequestId'],
  });
  const discountAmount = repeatVisit
    ? 0
    : Math.min(Math.max(Math.round(Number(discountValue || 0) * 100) / 100, 0), Math.max(totalFee, 0));
  const discountPercent = totalFee > 0 ? Math.round((discountAmount / totalFee) * 10000) / 100 : 0;
  const netFee = totalFee - discountAmount;
  const discountRequests = useDiscountRequests(
    { ids: discountRequestId ? [discountRequestId] : [] },
    Boolean(discountRequestId) && !isSuperAdmin,
  );
  const discountRequest = discountRequestId
    ? (discountRequests.data ?? []).find((r) => r.id === discountRequestId)
    : undefined;
  const discountApproval = (() => {
    if (isSuperAdmin || discountAmount <= 0 || discountPercent <= FREE_DISCOUNT_PERCENT)
      return { needed: false as const };
    if (appointment && discountAmount <= Number(appointment.discountAmount) + 0.005)
      return { needed: false as const };
    const fits =
      discountRequest?.scope === 'appointment' && discountAmount <= approvedDiscountLimit(discountRequest);
    return { needed: true as const, request: fits ? discountRequest : undefined };
  })();
  const askForDiscount = () => {
    const values = form.getValues();
    void askDiscount({
      purpose: 'appointment',
      saleAmount: totalFee.toFixed(2),
      discountPercent: String(Math.ceil((discountAmount / totalFee) * 10000) / 100),
      ...(appointment ? { appointmentId: appointment.id, patientId: appointment.patientId } : {}),
      ...(!appointment && values.patientMode === 'existing' && values.patientId
        ? { patientId: values.patientId }
        : {}),
      ...(!appointment && values.patientMode === 'new' && values.patient?.name?.trim()
        ? { customerName: values.patient.name.trim() }
        : {}),
    })
      .unwrap()
      .then((request) => {
        form.setValue('discountRequestId', request.id);
        toast.success('Sent to the Super Admin');
      })
      .catch(toastError);
  };

  const feeEditable = !repeatVisit && visitTypeValue === 'followup';

  useEffect(() => {
    if (repeatVisit || visitTypeValue === 'followup') return;
    if (editing && appointment) {
      if (doctorId === appointment.doctorId) form.setValue('fee', String(Number(appointment.fee)));
      else if (doctorFee) form.setValue('fee', String(Number(doctorFee)));
      return;
    }
    form.setValue('fee', doctorFee ? String(Number(doctorFee)) : '');
  }, [appointment, doctorFee, doctorId, editing, repeatVisit, visitTypeValue, form]);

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
    if (!shifting && discountApproval.needed && discountApproval.request?.status !== 'approved') {
      toast.error(
        'A discount above 5% needs the Super Admin. Ask for approval first, or lower the discount.',
      );
      return;
    }
    const discount =
      repeatVisit || shifting
        ? {}
        : {
            discountAmount: discountAmount.toFixed(2),
            ...(values.discountRequestId ? { discountRequestId: values.discountRequestId } : {}),
          };
    if (appointment) {
      if (shifting) {
        const toMap = [...existingPayments.map((p) => p.id), ...existingRefunds.map((r) => r.id)];
        if (toMap.some((mapId) => !accountMap[mapId])) {
          toast.error('Choose a new-branch account for every payment and refund');
          return;
        }
      }
      const body: AppointmentUpdate = {
        ...visit,
        ...discount,
        patientId: values.patientId,
        ...(shifting
          ? {
              branchId: shiftBranchId,
              paymentAccounts: existingPayments.map((p) => ({
                paymentId: p.id,
                accountSheetId: accountMap[p.id]!,
              })),
              refundAccounts: existingRefunds.map((r) => ({
                refundId: r.id,
                accountSheetId: accountMap[r.id]!,
              })),
            }
          : {}),
      };
      void update({ id: appointment.id, body })
        .unwrap()
        .then(async () => {
          if (shifting) {
            const home = isSuperAdmin ? branchStore.get() : (me?.profile.branchId ?? null);
            branchStore.setBookingBranch(shiftBranchId === home ? null : shiftBranchId);
          }
          try {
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
          } finally {
            if (shifting) dispatch(clearApiCacheKeepingMe());
          }
          submitKey.renew();
          toast.success(
            shifting
              ? values.payments.length
                ? 'Appointment moved to the new branch with the new payments'
                : 'Appointment moved to the new branch'
              : values.payments.length
                ? 'Appointment and payments saved'
                : 'Appointment updated',
          );
          payments.replace([]);
          handleOpenChange(false);
        })
        .catch((error) => applyServerErrors(form, error));
      return;
    }
    const proofs: File[] = [];
    const body: AppointmentInput = {
      ...visit,
      ...discount,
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
        toast.success(`Appointment #${appointmentNumber(created)} booked`);
        setRecordFiles([]);
        form.reset();
        const elsewhere = bookingBranchId !== OWN_BRANCH ? `?branch=${created.branchId}` : '';
        handleOpenChange(false);
        void navigate(`/print/appointment/${created.id}${elsewhere}`);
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
          chosenBranchName && `For ${chosenBranchName}: its doctors, time slots and account sheets.`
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

        {canShift ? (
          <FormSection title="Branch">
            <div className="space-y-2">
              <Label htmlFor="shift-branch">Move to branch</Label>
              <Select value={shiftBranchId} onValueChange={chooseShiftBranch}>
                <SelectTrigger id="shift-branch" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={OWN_BRANCH}>
                    {detail.data?.branch?.name ?? branchName ?? 'Current branch'} (current)
                  </SelectItem>
                  {(bookingBranches.data ?? [])
                    .filter((b) => b.id !== appointment?.branchId)
                    .map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.code} · {b.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Moving the appointment frees its time slot in the current branch. Choose a doctor of the new
                branch below.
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
              description="The patient comes back after a completed appointment."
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
              label={shifting ? 'Doctor (new branch)' : 'Doctor'}
              required
              disabled={isDoctor}
              placeholder={shifting ? 'Choose a doctor of the new branch' : 'Choose a doctor'}
              options={doctorOptions}
            />
            <TextField control={form.control} name="date" label="Date" type="date" required />
          </FieldRow>
          {stay ? (
            <p className="rounded-lg border border-info/30 bg-info-soft px-3 py-2 text-sm text-info-soft-foreground">
              In {stay.branchName} from {formatDate(stay.from)}{' '}
              {stay.to ? `to ${formatDate(stay.to)}` : 'until further notice'}. A physical visit on this date
              can be booked only in {stay.branchName}; an online one from any branch.
            </p>
          ) : null}
          {shifting ? null : (
            <DoctorSlots doctorId={doctorId || null} date={date} excludeId={appointment?.id} />
          )}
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
              disabled={!feeEditable}
              placeholder={doctorFee ? String(Number(doctorFee)) : '0'}
              description={
                feeEditable
                  ? "Editable for a follow up — change it, e.g. half the doctor's fee."
                  : "Set by the selected doctor's consultation fee."
              }
            />
          )}
        </FormSection>

        {shifting && (existingPayments.length > 0 || existingRefunds.length > 0) ? (
          <FormSection
            title="Move payments"
            description="Choose the new-branch account for each payment and refund on this appointment."
          >
            {shiftAccounts.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading accounts…</p>
            ) : (shiftAccounts.data ?? []).length === 0 ? (
              <p className="text-sm text-destructive">
                The new branch has no account sheets yet. Add one before moving a paid appointment.
              </p>
            ) : (
              <>
                {existingPayments.map((payment) => (
                  <AccountMapRow
                    key={payment.id}
                    label={`${formatMoney(payment.amount)} · ${METHOD_LABELS[payment.method]} · ${formatDate(payment.date)}`}
                    options={accountsFor(payment.method)}
                    value={accountMap[payment.id] ?? ''}
                    onChange={(value) => setAccountMap((prev) => ({ ...prev, [payment.id]: value }))}
                  />
                ))}
                {existingRefunds.map((refund) => (
                  <AccountMapRow
                    key={refund.id}
                    label={`Refund · ${formatMoney(refund.amount)} · ${METHOD_LABELS[refund.method]}`}
                    options={accountsFor(refund.method)}
                    value={accountMap[refund.id] ?? ''}
                    onChange={(value) => setAccountMap((prev) => ({ ...prev, [refund.id]: value }))}
                  />
                ))}
              </>
            )}
          </FormSection>
        ) : null}

        {canPay && !repeatVisit ? (
          <FormSection
            title="Payments"
            description={shifting ? 'New payments are received in the new branch accounts.' : undefined}
          >
            {shifting ? null : <ReceivingAccountsNotice error={accounts.error} />}
            {(shifting ? [] : existingPayments).map((payment) => (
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
                <div className="flex shrink-0 items-center gap-1">
                  {canEditPayment ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingPayment(payment)}
                    >
                      <Pencil />
                      Edit
                    </Button>
                  ) : null}
                  {canRemovePayment ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setRemovingPayment(payment)}
                    >
                      <Trash2 />
                      Remove
                    </Button>
                  ) : null}
                </div>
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
                <PaymentFields prefix={`payments.${index}.`} accounts={paymentAccounts ?? []} />
              </div>
            ))}
            {editing ? (
              <div className="grid grid-cols-3 gap-3 rounded-lg border bg-muted/40 px-4 py-3 text-sm">
                <div>
                  <div className="text-xs text-muted-foreground">Net fee</div>
                  <div className="font-semibold tabular-nums">{formatMoney(netFee)}</div>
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
                      netFee - paidNow > 0 ? 'text-destructive' : 'text-success',
                    )}
                  >
                    {formatMoney(Math.max(netFee - paidNow, 0))}
                  </div>
                </div>
              </div>
            ) : null}
            {paymentAccounts ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={payments.fields.length >= 10}
                onClick={() =>
                  payments.append(
                    emptyPayment(
                      payments.fields.length === 0 ? String(Math.max(netFee - paidNow, 0) || '') : '',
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

        {repeatVisit || shifting ? null : (
          <FormSection title="Discount">
            <MoneyField
              control={form.control}
              name="discount"
              label="Discount amount"
              placeholder="0"
              description="Enter the discount by hand. Whatever is not paid stays as remaining."
            />
            <div className="grid grid-cols-4 gap-3 rounded-lg border bg-muted/40 px-4 py-3 text-sm">
              <div>
                <div className="text-xs text-muted-foreground">Fee</div>
                <div className="font-semibold tabular-nums">{formatMoney(totalFee)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Discount</div>
                <div className="font-semibold tabular-nums">
                  {discountAmount > 0 ? `${formatMoney(discountAmount)} (${discountPercent}%)` : '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Net fee</div>
                <div className="font-semibold tabular-nums">{formatMoney(netFee)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Remaining</div>
                <div
                  className={cn(
                    'font-semibold tabular-nums',
                    netFee - paidNow > 0 ? 'text-destructive' : 'text-success',
                  )}
                >
                  {formatMoney(Math.max(netFee - paidNow, 0))}
                </div>
              </div>
            </div>
            <DiscountApproval
              approval={discountApproval}
              asking={askDiscountState.isLoading}
              onAsk={askForDiscount}
            />
          </FormSection>
        )}

        {editing ? null : (
          <FormSection title="Medical record">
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
      <ConfirmDialog
        open={removingPayment !== null}
        onOpenChange={(o) => !o && setRemovingPayment(null)}
        title="Remove this payment?"
        description={
          removingPayment
            ? `${formatMoney(removingPayment.amount)} · ${METHOD_LABELS[removingPayment.method]} is removed from the account balance and payment reports.`
            : undefined
        }
        confirmLabel="Remove"
        destructive
        onConfirm={() =>
          appointment && removingPayment
            ? removePayment({ appointmentId: appointment.id, paymentId: removingPayment.id })
                .unwrap()
                .then(() => toast.success('Payment removed'))
                .catch(toastError)
            : undefined
        }
      />
    </Form>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { useIdempotencyKey } from '@/lib/api/idempotency';
import {
  AlertTriangle,
  ArrowLeft,
  Loader2,
  Minus,
  Plus,
  Save,
  ShoppingCart,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useHasDispatch, useOnlineSalesAllowed } from '@/lib/auth/branches';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { ChoiceField } from '@/components/shared/choice-field';
import { Combobox } from '@/components/shared/combobox';
import { ErrorState } from '@/components/shared/error-state';
import { TextField, TextareaField } from '@/components/shared/form-fields';
import { MoneyInput } from '@/components/shared/money-input';
import { PageHeader } from '@/components/shared/page-header';
import { DetailSkeleton } from '@/components/shared/skeletons';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import {
  emptyPayment,
  PaymentFields,
  paymentSchema,
  ReceivingAccountsNotice,
  toPaymentBody,
} from '@/features/appointments/payment-fields';
import { useReceivingAccounts } from '@redux/features/appointments';
import { patientsApi, usePatientSearch } from '@redux/features/patients';
import {
  patientDefaults,
  PatientFields,
  patientFieldsSchema,
  type PatientFieldValues,
  toPatientInput,
} from '@/features/patients/patient-fields';
import { ApiError } from '@/lib/api/client';
import { applyServerErrors, toastError, toastInvalid } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';
import { getRegion } from '@/lib/region';
import { formatDate, formatMoney, formatQuantity, isoDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { optionalText } from '@/lib/validation';
import {
  salesApi,
  useCreateSaleMutation,
  useGetSaleDoctorsQuery,
  type Sale,
  type SaleInput,
} from '@redux/features/sales';
import { PosCatalog, type CatalogPick } from './pos-catalog';
import { BillPreviewDialog } from './bill-preview-dialog';
import { useAskDiscountMutation, useDiscountRequests } from '@redux/features/discount-requests';
import { approvedDiscountLimit, DiscountApproval } from './discount-approval';
import { findItemBySerial } from '@redux/features/inventory';
import { earlierBatchProblem } from '@/features/inventory/constants';
import { branchStore } from '@/lib/auth/session';
import { clearApiCacheKeepingMe } from '@redux/features/auth';
import { useAppDispatch } from '@redux/hooks';

const FREE_DISCOUNT_PERCENT = 5;

const lineSchema = z.object({
  kind: z.literal('product'),
  refId: z.string(),
  name: z.string(),
  price: z.string(),
  available: z.string().optional(),
  tracked: z.boolean().optional(),
  discountRequestId: z.string().optional(),
  approvedDiscount: z.string().optional(),
  discount: z
    .string()
    .trim()
    .regex(/^(\d{1,2}(\.\d{1,2})?)?$/, '%')
    .refine((v) => !v || Number(v) <= 99, 'At most 99')
    .optional(),
  qty: z
    .string()
    .trim()
    .regex(/^\d{1,10}(\.\d{1,3})?$/, 'Qty')
    .refine((v) => Number(v) > 0, 'Qty'),
});

const schema = z
  .object({
    patientMode: z.enum(['existing', 'new']),
    patientId: z.string(),
    patient: z.custom<PatientFieldValues>(),
    saleType: z.enum(['office', 'online']),
    city: z.string().trim().max(100),
    date: z.string().min(1, 'Choose a date'),
    note: optionalText(2000),
    items: z.array(lineSchema).min(1, 'Add at least one product'),
    pieces: z.array(z.object({ serial: z.string(), productId: z.string(), productName: z.string() })),
    autoDiscount: z.boolean(),
    overallRequestId: z.string().optional(),
    discountPercent: z
      .string()
      .trim()
      .regex(/^(\d{1,2}(\.\d{1,2})?)?$/, 'Use a percentage')
      .refine((v) => !v || Number(v) <= 99, 'At most 99'),
    payments: z.array(paymentSchema).max(10),
  })
  .superRefine((v, ctx) => {
    if (v.patientMode === 'existing') {
      if (!v.patientId) ctx.addIssue({ code: 'custom', path: ['patientId'], message: 'Choose the customer' });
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

interface Shortage {
  productId: string;
  productName: string;
  available: string;
  required: string;
  expired?: string;
}

const discountText = (percent: string) => (Number(percent) ? String(Number(percent)) : '');

export function lineAmounts(line: { qty?: string; price?: string; discount?: string }) {
  const gross = (Number(line.qty) || 0) * (Number(line.price) || 0);
  const off = Math.round(gross * (Number(line.discount) || 0)) / 100;
  return { gross, off, net: gross - off };
}

function fromSale(sale: Sale | undefined): Values {
  const lines: Values['items'] = [];
  for (const item of sale?.items ?? []) {
    lines.push({
      kind: 'product',
      refId: item.productId,
      name: item.product?.name ?? 'Product',
      price: item.unitPrice,
      qty: String(Number(item.qty)),
      tracked: (sale?.serials ?? []).some((p) => p.productId === item.productId),
      discount: discountText(item.discountPercent),
      approvedDiscount: discountText(item.discountPercent),
    });
  }
  const names = new Map((sale?.items ?? []).map((i) => [i.productId, i.product?.name ?? 'Product']));
  const pieces = (sale?.serials ?? [])
    .filter((p) => p.status === 'sold')
    .map((p) => ({
      serial: p.serial,
      productId: p.productId,
      productName: names.get(p.productId) ?? 'Product',
    }));
  return {
    patientMode: 'existing',
    patientId: sale?.patientId ?? '',
    patient: patientDefaults(),
    saleType: sale?.saleType ?? 'office',
    city: sale?.city ?? '',
    date: sale?.date ?? isoDate(),
    note: sale?.note ?? null,
    items: lines,
    pieces,
    autoDiscount: !sale && getRegion().clinic,
    discountPercent: sale ? String(Number(sale.discountPercent)) : '0',
    payments: [],
  };
}

function Totals({ values, deliveryCharge }: { values: Values; deliveryCharge: number }) {
  const subtotal = values.items.reduce((sum, l) => sum + lineAmounts(l).net, 0);
  const lineOff = values.items.reduce((sum, l) => sum + lineAmounts(l).off, 0);
  const received = values.payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const discount = values.autoDiscount
    ? Math.min(subtotal, Math.max(0, subtotal + deliveryCharge - received))
    : (subtotal * (Number(values.discountPercent) || 0)) / 100;
  const total = subtotal - discount + deliveryCharge;
  const qty = values.items.reduce((sum, l) => sum + (Number(l.qty) || 0), 0);
  const percent = values.autoDiscount
    ? subtotal > 0
      ? Math.round((discount / subtotal) * 10000) / 100
      : 0
    : Number(values.discountPercent) || 0;
  const rows: [string, string][] = [
    ['Total qty', formatQuantity(qty)],
    ...(lineOff > 0
      ? ([
          ['Products before discount', formatMoney(subtotal + lineOff)],
          ['Product discounts', `− ${formatMoney(lineOff)}`],
        ] as [string, string][])
      : []),
    ['Sub amount', formatMoney(subtotal)],
    ...(discount > 0
      ? ([[`Overall discount (${percent}%)`, `− ${formatMoney(discount)}`]] as [string, string][])
      : []),
    ...(deliveryCharge > 0 ? ([['Delivery charge', formatMoney(deliveryCharge)]] as [string, string][]) : []),
  ];
  return (
    <div className="space-y-1.5 rounded-lg bg-muted/50 p-3 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between">
          <span className="text-muted-foreground">{label}</span>
          <span className="tabular-nums">{value}</span>
        </div>
      ))}
      <div className="flex items-baseline justify-between border-t pt-2">
        <span className="font-medium">Total</span>
        <span className="text-lg font-semibold tabular-nums">{formatMoney(total)}</span>
      </div>
    </div>
  );
}

const NEW_CUSTOMER = 'new';

function PosForm({ sale }: { sale?: Sale }) {
  const navigate = useNavigate();
  const { can, isSuperAdmin } = useAuth();
  const [askDiscount, askDiscountState] = useAskDiscountMutation();
  const [saved, setSaved] = useState<{ id: string; invoiceNo: string } | null>(null);
  const editing = Boolean(sale);
  const [create, createState] = useCreateSaleMutation();
  const saleKey = useIdempotencyKey();
  const [update, updateState] = salesApi.useSave();
  const accounts = useReceivingAccounts(!editing);
  const [patientSearch, setPatientSearch] = useState('');
  const patients = usePatientSearch(patientSearch);
  const [patientLabel, setPatientLabel] = useState<string | null>(
    sale?.patient ? `${sale.patient.name} #${sale.patient.patientNo} · ${sale.patient.phone}` : null,
  );
  const [shortages, setShortages] = useState<Shortage[]>([]);
  const [savePatient, savePatientState] = patientsApi.useSave();
  const form = useForm<Values, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: fromSale(sale),
  });
  const lines = useFieldArray({ control: form.control, name: 'items' });
  const payments = useFieldArray({ control: form.control, name: 'payments' });
  const values = useWatch({ control: form.control }) as Values;
  const customerKey = values.patientMode === 'existing' ? values.patientId : NEW_CUSTOMER;
  const saleDoctors = useGetSaleDoctorsQuery(
    (values.patientMode === 'existing' && values.patientId) || null,
    { skip: !getRegion().clinic },
  );
  const [pickedDoctor, setPickedDoctor] = useState<{ customer: string; doctorId: string | null } | null>(
    null,
  );
  const doctorPicked = pickedDoctor !== null && (editing || pickedDoctor.customer === customerKey);
  const suggestedDoctorId = sale ? sale.doctorId : (saleDoctors.currentData?.suggestedDoctorId ?? null);
  const doctorId = doctorPicked ? pickedDoctor.doctorId : suggestedDoctorId;
  const doctorChoice = doctorPicked || (!sale && saleDoctors.currentData) ? { doctorId } : {};
  const customerOf = () =>
    values.patientMode === 'existing'
      ? values.patientId
        ? { patientId: values.patientId }
        : {}
      : values.patient?.name?.trim()
        ? { customerName: values.patient.name.trim() }
        : {};
  const requestIds = [
    ...new Set([
      ...(values.items ?? []).flatMap((l) => (l.discountRequestId ? [l.discountRequestId] : [])),
      ...(values.overallRequestId ? [values.overallRequestId] : []),
    ]),
  ];
  const discountRequests = useDiscountRequests({ ids: requestIds }, requestIds.length > 0 && !isSuperAdmin);
  const requestById = new Map((discountRequests.data ?? []).map((r) => [r.id, r]));
  const approvalOf = (line: Values['items'][number] | undefined) => {
    const percent = Number(line?.discount) || 0;
    if (!line || percent <= FREE_DISCOUNT_PERCENT || isSuperAdmin || !getRegion().clinic)
      return { needed: false as const };
    if (line.approvedDiscount && Number(line.approvedDiscount) === percent) return { needed: false as const };
    const request = line.discountRequestId ? requestById.get(line.discountRequestId) : undefined;
    const fits =
      request &&
      Number(request.discountPercent) === percent &&
      (Number(line.qty) || 0) <= Number(request.qty) &&
      request.productId === line.refId;
    return { needed: true as const, request: fits ? request : undefined };
  };
  const saleAmount = (values.items ?? []).reduce((sum, l) => sum + lineAmounts(l).net, 0);
  const received = (values.payments ?? []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const deliveryCharge = sale
    ? Number(sale.deliveryCharge)
    : values.saleType === 'online' && saleAmount > 0
      ? Number(getRegion().onlineDeliveryCharge)
      : 0;
  const autoAmount = Math.min(
    saleAmount,
    Math.max(0, Math.round((saleAmount + deliveryCharge - received) * 100) / 100),
  );
  const autoPercent = saleAmount > 0 ? Math.round((autoAmount / saleAmount) * 10000) / 100 : 0;
  const overallApproval = () => {
    const percent = values.autoDiscount ? autoPercent : Number(values.discountPercent) || 0;
    const amount = values.autoDiscount ? autoAmount : Math.round(saleAmount * percent) / 100;
    if (percent <= FREE_DISCOUNT_PERCENT || isSuperAdmin || !getRegion().clinic)
      return { needed: false as const };
    if (sale && percent <= Number(sale.discountPercent) && amount <= Number(sale.discountAmount) + 0.005)
      return { needed: false as const };
    const request = values.overallRequestId ? requestById.get(values.overallRequestId) : undefined;
    const fits = request && request.scope === 'sale' && amount <= approvedDiscountLimit(request);
    return { needed: true as const, request: fits ? request : undefined };
  };
  const hasDispatch = useHasDispatch();
  const onlineAllowed = useOnlineSalesAllowed();
  const { replace: replaceLines } = lines;
  useEffect(() => {
    if (sale || !hasDispatch) return;
    const sub = form.watch((_, { name }) => {
      if (name === 'saleType') replaceLines([]);
    });
    return () => sub.unsubscribe();
  }, [form, sale, hasDispatch, replaceLines]);
  const paidOn = (values.payments ?? [])
    .map((p) => p.date)
    .filter(Boolean)
    .sort()[0];
  useEffect(() => {
    if (!sale && paidOn && form.getValues('date') !== paidOn) form.setValue('date', paidOn);
  }, [form, sale, paidOn]);
  const patientMode = values.patientMode;
  const direct = Boolean(getRegion().directOnlineSales);
  const bookedOnline = values.saleType === 'online' && !direct;
  const saving = createState.isLoading || updateState.isLoading;
  const shortProducts = new Set(shortages.map((s) => s.productId));

  const withinStock = (line: { name: string; available?: string }, qty: number) => {
    if (line.available === undefined || qty <= Number(line.available)) return true;
    toast.error(`Only ${formatQuantity(line.available)} ${line.name} in stock`);
    return false;
  };

  const pick = (item: CatalogPick) => {
    const current = form.getValues('items');
    const index = current.findIndex((l) => l.kind === item.kind && l.refId === item.refId);
    const line = current[index];
    if (line) {
      const qty = (Number(line.qty) || 0) + 1;
      if (!withinStock({ name: line.name, available: line.available ?? item.available }, qty)) return;
      form.setValue(`items.${index}.qty`, String(qty), { shouldDirty: true });
      return;
    }
    if (!withinStock(item, 1)) return;
    lines.append({ ...item, qty: '1' });
  };

  const syncPieces = (productId: string, name: string, price: string) => {
    const count = form.getValues('pieces').filter((p) => p.productId === productId).length;
    const qty = Math.max(0, count);
    const current = form.getValues('items');
    const index = current.findIndex((l) => l.kind === 'product' && l.refId === productId);
    if (index >= 0 && qty === 0) lines.remove(index);
    else if (index >= 0) form.setValue(`items.${index}.qty`, String(qty), { shouldDirty: true });
    else if (qty > 0)
      lines.append({ kind: 'product', refId: productId, name, price, tracked: true, qty: String(qty) });
  };

  const addPiece = async (code: string) => {
    try {
      const piece = await findItemBySerial(code);
      if (piece.status !== 'in_stock') {
        toast.error(
          `${piece.serial} ${piece.status === 'sold' ? `is already sold (${piece.invoiceNo ?? ''})` : `is ${piece.status.replace('_', ' ')}`}`,
        );
        return;
      }
      if (piece.expiryDate && piece.expiryDate < form.getValues('date')) {
        toast.error(`${piece.serial} expired on ${formatDate(piece.expiryDate)}`);
        return;
      }
      if (form.getValues('pieces').some((p) => p.serial === piece.serial)) {
        toast.error(`${piece.serial} is already in the cart`);
        return;
      }
      const earlier = earlierBatchProblem(
        piece,
        form.getValues('pieces').map((p) => p.serial),
      );
      if (earlier) {
        toast.error(earlier);
        return;
      }
      form.setValue('pieces', [
        ...form.getValues('pieces'),
        { serial: piece.serial, productId: piece.productId, productName: piece.productName },
      ]);
      syncPieces(piece.productId, piece.productName, piece.salePrice);
      toast.success(`${piece.productName} · ${piece.serial}`);
    } catch (error) {
      toastError(error);
    }
  };

  const removePiece = (serial: string) => {
    const piece = form.getValues('pieces').find((p) => p.serial === serial);
    if (!piece) return;
    form.setValue(
      'pieces',
      form.getValues('pieces').filter((p) => p.serial !== serial),
    );
    const line = form.getValues('items').find((l) => l.kind === 'product' && l.refId === piece.productId);
    syncPieces(piece.productId, piece.productName, line?.price ?? '0');
  };

  const step = (index: number, delta: number) => {
    const line = form.getValues(`items.${index}`);
    const qty = (Number(line.qty) || 0) + delta;
    if (qty <= 0) lines.remove(index);
    else if (delta < 0 || withinStock(line, qty))
      form.setValue(`items.${index}.qty`, String(qty), { shouldDirty: true });
  };

  const handleError = (error: unknown) => {
    if (error instanceof ApiError && error.status === 422) {
      const details = error.details as { shortages?: Shortage[] } | undefined;
      if (details?.shortages?.length) {
        setShortages(details.shortages);
        toast.error('Not enough stock for some products');
        return;
      }
    }
    applyServerErrors(form, error);
  };

  const cityEdited = useRef(Boolean(sale));
  const newPatientCity = values.patientMode === 'new' ? values.patient?.city : undefined;
  useEffect(() => {
    if (newPatientCity && !cityEdited.current) form.setValue('city', newPatientCity);
  }, [newPatientCity, form]);

  const submit = form.handleSubmit((v) => {
    if (!sale && v.payments.length === 0) {
      form.setError('payments', { message: 'Add the payment. A sale is saved only with its payment.' });
      toast.error('Add the payment first. A sale is saved only with its payment.');
      return;
    }
    setShortages([]);
    const waiting = v.items.filter((l) => {
      const approval = approvalOf(l);
      return approval.needed && approval.request?.status !== 'approved';
    });
    if (waiting.length) {
      toast.error(
        `${waiting.map((l) => l.name).join(', ')}: the product discount needs the Super Admin's approval first.`,
      );
      return;
    }
    const overall = overallApproval();
    if (overall.needed && overall.request?.status !== 'approved') {
      toast.error("The overall discount needs the Super Admin's approval first.");
      return;
    }
    const overallRequest = overall.needed && overall.request ? { discountRequestId: overall.request.id } : {};
    const items = v.items.map((l) => {
      const approval = approvalOf(l);
      return {
        productId: l.refId,
        qty: l.qty,
        ...(l.discount ? { discountPercent: l.discount } : {}),
        ...(approval.needed && approval.request ? { discountRequestId: approval.request.id } : {}),
      };
    });
    const serials = v.pieces.map((p) => p.serial);
    if (bookedOnline && serials.length) {
      toast.error(
        'Online orders are scanned when they are dispatched. Remove the scanned labels or choose Office sale.',
      );
      return;
    }
    if (sale) {
      void update({
        id: sale.id,
        body: {
          patientId: v.patientId,
          ...doctorChoice,
          date: v.date,
          saleType: v.saleType,
          ...(v.city ? { city: v.city } : {}),
          note: v.note,
          items,
          serials,
          discountPercent: v.discountPercent || '0',
          ...overallRequest,
        },
      })
        .unwrap()
        .then(() => {
          toast.success(`${sale.invoiceNo} updated`);
          void navigate(`/sales/${sale.id}`);
        })
        .catch(handleError);
      return;
    }
    const proofs: File[] = [];
    const body: SaleInput = {
      ...(v.patientMode === 'existing'
        ? { patientId: v.patientId }
        : { patient: toPatientInput(patientFieldsSchema.parse(v.patient)) }),
      ...doctorChoice,
      date: v.date,
      saleType: v.saleType,
      ...(v.city ? { city: v.city } : {}),
      note: v.note,
      items,
      ...(serials.length ? { serials } : {}),
      autoDiscount: v.autoDiscount,
      ...(v.autoDiscount ? {} : { discountPercent: v.discountPercent || '0' }),
      ...overallRequest,
      payments: v.payments.map((p) => {
        const proofIndexes = p.method === 'online' ? p.proofs.map((file) => proofs.push(file) - 1) : [];
        return { ...toPaymentBody(p), ...(proofIndexes.length ? { proofIndexes } : {}) };
      }),
    };
    void create({ body, proofs, idempotencyKey: saleKey.key })
      .unwrap()
      .then((created) => {
        saleKey.renew();
        toast.success(
          created.saleType === 'online' && !direct
            ? `Order ${created.invoiceNo} booked · awaiting dispatch`
            : `Sale ${created.invoiceNo} saved`,
        );
        setSaved({ id: created.id, invoiceNo: created.invoiceNo });
      })
      .catch(handleError);
  }, toastInvalid);

  const itemsError = form.formState.errors.items?.root?.message ?? form.formState.errors.items?.message;

  return (
    <Form {...form}>
      <form onSubmit={submit} noValidate className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_28rem]">
        <section className="min-w-0 rounded-xl border bg-card p-4 shadow-xs">
          <PosCatalog
            online={bookedOnline}
            onPick={pick}
            onPiece={addPiece}
            inCart={(kind, refId) => {
              const line = values.items.find((l) => l.kind === kind && l.refId === refId);
              return line ? formatQuantity(line.qty) : undefined;
            }}
          />
        </section>

        <aside className="space-y-4 xl:sticky xl:top-[calc(var(--topbar-height)+1.5rem)] xl:self-start">
          <section className="space-y-4 rounded-xl border bg-card p-4 shadow-xs">
            {patientMode === 'existing' ? (
              <FormField
                control={form.control}
                name="patientId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Customer<span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Combobox
                        value={field.value}
                        onChange={(value, option) => {
                          field.onChange(value ?? '');
                          setPatientLabel(option ? `${option.label} · ${option.hint ?? ''}` : null);
                          const city = option?.hint?.split(' · ')[1];
                          if (city && !cityEdited.current) form.setValue('city', city);
                        }}
                        selectedLabel={patientLabel}
                        onSearchChange={setPatientSearch}
                        loading={patients.isFetching && !patients.data}
                        placeholder="Search by phone or name"
                        listClassName="max-h-52"
                        options={(patients.data ?? []).map((p) => ({
                          value: p.id,
                          label: `${p.name} #${p.patientNo}`,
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
                                  }}
                                >
                                  <UserPlus />
                                  Add a new customer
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
              <div className="space-y-3 rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">New customer</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => form.setValue('patientMode', 'existing')}
                  >
                    <X />
                    Pick existing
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
                <div className="flex items-center justify-between gap-3 border-t pt-3">
                  <p className="text-xs text-muted-foreground">
                    Save the customer now so the details stay even if you leave this page.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    disabled={savePatientState.isLoading}
                    onClick={() => {
                      const parsed = patientFieldsSchema.safeParse(form.getValues('patient'));
                      if (!parsed.success) {
                        for (const issue of parsed.error.issues) {
                          form.setError(`patient.${issue.path.map(String).join('.')}` as 'patient', {
                            message: issue.message,
                          });
                        }
                        toast.error('Fill in the customer details first');
                        return;
                      }
                      void savePatient({ body: toPatientInput(parsed.data) })
                        .unwrap()
                        .then(({ data }) => {
                          form.setValue('patientMode', 'existing');
                          form.setValue('patientId', data.id, { shouldValidate: true });
                          setPickedDoctor((picked) =>
                            picked?.customer === NEW_CUSTOMER ? { ...picked, customer: data.id } : picked,
                          );
                          form.setValue('patient', patientDefaults());
                          setPatientLabel(`${data.name} · ${data.phone}`);
                          if (data.city && !cityEdited.current) form.setValue('city', data.city);
                          toast.success(`${data.name} saved as a customer`);
                        })
                        .catch((error) => toastError(error));
                    }}
                  >
                    {savePatientState.isLoading ? <Loader2 className="animate-spin" /> : <Save />}
                    Save customer
                  </Button>
                </div>
              </div>
            )}
            {getRegion().clinic ? (
              <div className="space-y-1.5">
                <div className="text-sm font-medium">Doctor</div>
                <Combobox
                  value={doctorId}
                  onChange={(value) => setPickedDoctor({ customer: customerKey, doctorId: value ?? null })}
                  selectedLabel={sale?.doctor?.id === doctorId ? sale?.doctor?.name : undefined}
                  loading={saleDoctors.isLoading}
                  clearable
                  placeholder="No doctor"
                  aria-label="Doctor"
                  options={(saleDoctors.data?.doctors ?? []).map((d) => ({ value: d.id, label: d.name }))}
                />
                <p className="text-xs text-muted-foreground">
                  {!doctorPicked && !sale && doctorId
                    ? 'From the customer’s last appointment. Change it if another doctor made this sale.'
                    : 'The sale counts for this doctor in the reports.'}
                </p>
              </div>
            ) : null}
            {sale ? (
              <div className="space-y-1">
                <div className="text-sm font-medium">Sale type</div>
                <div className="text-sm text-muted-foreground">
                  {sale.saleType === 'online' ? 'Online sale' : 'Office sale'} · cannot change after saving
                </div>
              </div>
            ) : (
              <ChoiceField
                control={form.control}
                name="saleType"
                label="Sale type"
                description={
                  !onlineAllowed
                    ? 'This branch takes office sales only. The Super Admin turns on online sales per branch.'
                    : values.saleType === 'online'
                      ? direct
                        ? `${formatMoney(getRegion().onlineDeliveryCharge)} delivery charge is added. The stock leaves the inventory when the sale is saved.`
                        : hasDispatch
                          ? 'Pick from the Dispatch Department stock.'
                          : 'The stock is booked now and leaves the inventory when the order is dispatched and scanned.'
                      : hasDispatch && !direct
                        ? 'Switching the sale type clears the cart: online orders use the Dispatch Department stock.'
                        : undefined
                }
                options={
                  onlineAllowed
                    ? [
                        { value: 'office', label: 'Office sale' },
                        { value: 'online', label: 'Online sale' },
                      ]
                    : [{ value: 'office', label: 'Office sale' }]
                }
              />
            )}
            {editing ? (
              <TextField control={form.control} name="date" label="Sale date" type="date" required />
            ) : (
              <div className="space-y-1">
                <div className="text-sm font-medium">Sale date</div>
                <div className="flex h-9 items-center rounded-md border bg-muted/40 px-3 text-sm tabular-nums">
                  {paidOn ? formatDate(paidOn) : 'Comes from the payment date'}
                </div>
                <p className="text-xs text-muted-foreground">A sale is dated the day its money came in.</p>
              </div>
            )}
          </section>

          <section className="rounded-xl border bg-card shadow-xs">
            <header className="flex items-center justify-between border-b px-4 py-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <ShoppingCart className="size-4" />
                Cart
              </h2>
              <span className="text-xs text-muted-foreground">{lines.fields.length} lines</span>
            </header>
            {shortages.length ? (
              <div className="m-3 flex gap-2 rounded-lg border border-destructive/40 bg-destructive-soft p-3 text-sm text-destructive-soft-foreground">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <ul className="space-y-0.5">
                  {shortages.map((s) => (
                    <li key={s.productId}>
                      {s.productName}: need {formatQuantity(s.required)}, only {formatQuantity(s.available)}{' '}
                      in stock
                      {s.expired ? ` (${formatQuantity(s.expired)} more are expired and cannot be sold)` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {lines.fields.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                {(itemsError ?? getRegion().clinic)
                  ? 'Tap products or scan barcodes to add them.'
                  : 'Tap products to add them.'}
              </p>
            ) : (
              <ul className="max-h-80 divide-y overflow-y-auto">
                {lines.fields.map((field, index) => {
                  const line = values.items[index];
                  const overStock =
                    line?.available !== undefined && (Number(line.qty) || 0) > Number(line.available);
                  const short = shortProducts.has(field.refId) || overStock;
                  return (
                    <li
                      key={field.id}
                      className={cn('flex items-center gap-2 px-4 py-2.5', short && 'bg-destructive-soft/50')}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{field.name}</div>
                        <div className="text-xs text-muted-foreground tabular-nums">
                          {formatMoney(line?.price)} each
                          {line?.available !== undefined ? (
                            <span className={cn(overStock && 'font-medium text-destructive')}>
                              {' · '}
                              {formatQuantity(line.available)} in stock
                            </span>
                          ) : null}
                        </div>
                        <DiscountApproval
                          approval={approvalOf(line)}
                          asking={askDiscountState.isLoading}
                          onAsk={() => {
                            if (!line) return;
                            askDiscount({
                              productId: line.refId,
                              qty: line.qty,
                              discountPercent: line.discount ?? '0',
                              ...customerOf(),
                            })
                              .unwrap()
                              .then((request) => {
                                form.setValue(`items.${index}.discountRequestId`, request.id);
                                toast.success('Sent to the Super Admin');
                              })
                              .catch(toastError);
                          }}
                        />
                        {line?.tracked ? (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {(values.pieces ?? [])
                              .filter((p) => p.productId === field.refId)
                              .map((p) => (
                                <span
                                  key={p.serial}
                                  className="inline-flex items-center gap-0.5 rounded-md border bg-muted/50 py-0.5 pr-0.5 pl-1.5 font-mono text-[11px]"
                                >
                                  {p.serial}
                                  <button
                                    type="button"
                                    className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                    aria-label={`Remove ${p.serial}`}
                                    onClick={() => removePiece(p.serial)}
                                  >
                                    <X className="size-3" />
                                  </button>
                                </span>
                              ))}
                          </div>
                        ) : null}
                      </div>
                      <div className="flex items-center">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-7"
                          aria-label="Less"
                          disabled={line?.tracked && !bookedOnline}
                          onClick={() => step(index, -1)}
                        >
                          <Minus />
                        </Button>
                        <FormField
                          control={form.control}
                          name={`items.${index}.qty`}
                          render={({ field: qty }) => (
                            <MoneyInput
                              prefix=""
                              decimals={3}
                              aria-label={`${field.name} quantity`}
                              className={cn('mx-1 h-7 w-14 px-1 text-center', short && 'border-destructive')}
                              {...qty}
                              readOnly={line?.tracked && !bookedOnline}
                            />
                          )}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-7"
                          aria-label="More"
                          disabled={line?.tracked && !bookedOnline}
                          onClick={() => step(index, 1)}
                        >
                          <Plus />
                        </Button>
                      </div>
                      <FormField
                        control={form.control}
                        name={`items.${index}.discount`}
                        render={({ field: off, fieldState }) => (
                          <div className="relative" title="Discount on this product only">
                            <MoneyInput
                              prefix=""
                              decimals={2}
                              maxValue={99}
                              placeholder="0"
                              aria-label={`${field.name} discount percent`}
                              className={cn(
                                'h-7 w-16 pr-5 pl-1.5 text-right',
                                fieldState.error && 'border-destructive',
                              )}
                              {...off}
                              value={off.value ?? ''}
                            />
                            <span className="pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2 text-xs text-muted-foreground">
                              %
                            </span>
                          </div>
                        )}
                      />
                      <span className="w-24 text-right text-sm font-medium tabular-nums">
                        {line && lineAmounts(line).off > 0 ? (
                          <span className="block text-xs font-normal text-muted-foreground line-through">
                            {formatMoney(lineAmounts(line).gross)}
                          </span>
                        ) : null}
                        {formatMoney(line ? lineAmounts(line).net : 0)}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7 text-muted-foreground"
                        aria-label={`Remove ${field.name}`}
                        onClick={() => {
                          if (line?.tracked) {
                            form.setValue(
                              'pieces',
                              form.getValues('pieces').filter((p) => p.productId !== field.refId),
                            );
                          }
                          lines.remove(index);
                        }}
                      >
                        <X />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="space-y-4 rounded-xl border bg-card p-4 shadow-xs">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium">Discount</div>
                  <div className="text-xs text-muted-foreground">Overall discount on the sub amount.</div>
                  <DiscountApproval
                    approval={overallApproval()}
                    asking={askDiscountState.isLoading}
                    onAsk={() =>
                      askDiscount({
                        saleAmount: saleAmount.toFixed(2),
                        discountPercent: values.autoDiscount
                          ? String(autoPercent)
                          : values.discountPercent || '0',
                        ...customerOf(),
                      })
                        .unwrap()
                        .then((request) => {
                          form.setValue('overallRequestId', request.id);
                          toast.success('Sent to the Super Admin');
                        })
                        .catch(toastError)
                    }
                  />
                </div>
                {values.autoDiscount ? (
                  <div
                    className="flex h-9 w-24 items-center justify-end rounded-md border bg-muted/40 px-3 text-sm tabular-nums"
                    aria-label="Auto discount percent"
                  >
                    {autoPercent}%
                  </div>
                ) : (
                  <FormField
                    control={form.control}
                    name="discountPercent"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <MoneyInput
                            prefix="%"
                            decimals={2}
                            maxValue={99}
                            className="w-24"
                            aria-label="Discount percent"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>
              {!editing && getRegion().clinic ? (
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3">
                  <div>
                    <div className="text-sm font-medium">Auto discount</div>
                  </div>
                  <FormField
                    control={form.control}
                    name="autoDiscount"
                    render={({ field }) => (
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        aria-label="Auto discount"
                      />
                    )}
                  />
                </label>
              ) : null}
            </div>

            {!editing ? (
              <div className="space-y-3">
                <ReceivingAccountsNotice error={accounts.error} />
                {payments.fields.map((field, index) => (
                  <div key={field.id} className="space-y-3 rounded-lg border p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Payment {index + 1}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        aria-label="Remove payment"
                        onClick={() => payments.remove(index)}
                      >
                        <X />
                      </Button>
                    </div>
                    <PaymentFields
                      prefix={`payments.${index}.`}
                      accounts={accounts.data ?? []}
                      maxProofs={5}
                    />
                  </div>
                ))}
                {accounts.data ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={payments.fields.length >= 10}
                    onClick={() => payments.append(emptyPayment())}
                  >
                    <Plus />
                    Add payment
                  </Button>
                ) : null}
                {payments.fields.length === 0 ? (
                  <p
                    className={cn(
                      'text-xs',
                      form.formState.errors.payments ? 'text-destructive' : 'text-muted-foreground',
                    )}
                  >
                    {direct
                      ? 'A sale is saved only with its payment.'
                      : 'A sale is saved only with its payment. New payments wait for approval before the sale shows as paid.'}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Payments are managed on the sale page.</p>
            )}

            <Totals values={values} deliveryCharge={deliveryCharge} />
            <TextareaField control={form.control} name="note" label="Note" rows={2} />
            <Button type="submit" className="h-11 w-full text-base" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />}
              {editing ? 'Save changes' : 'Save sale & print bill'}
            </Button>
          </section>
        </aside>
      </form>
      {saved ? (
        <BillPreviewDialog
          saleId={saved.id}
          invoiceNo={saved.invoiceNo}
          open
          onClose={() => {
            setSaved(null);
            void navigate('/sales');
          }}
        />
      ) : null}
    </Form>
  );
}

export function PosPage() {
  const { id } = useParams();
  const sale = salesApi.useDetail(id);
  const { me, isSuperAdmin } = useAuth();
  const dispatch = useAppDispatch();
  const saleBranchId = sale.data?.branchId ?? null;
  const elsewhere =
    !isSuperAdmin &&
    Boolean(me?.profile.canBookAllBranches) &&
    saleBranchId !== null &&
    saleBranchId !== me?.branch?.id;
  const switching = elsewhere && branchStore.bookingBranch() !== saleBranchId;

  useEffect(() => {
    if (switching && branchStore.setBookingBranch(saleBranchId)) dispatch(clearApiCacheKeepingMe());
  }, [switching, saleBranchId, dispatch]);

  if (id && (sale.isLoading || switching)) return <DetailSkeleton />;
  if (id && (sale.error || !sale.data))
    return <ErrorState error={sale.error} onRetry={() => void sale.refetch()} />;

  return (
    <>
      {id ? (
        <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2 text-muted-foreground">
          <Link to={`/sales/${id}`}>
            <ArrowLeft />
            {sale.data?.invoiceNo}
          </Link>
        </Button>
      ) : null}
      <PageHeader
        title={id ? `Edit sale ${sale.data?.invoiceNo ?? ''}` : 'Add sale'}
        description={
          id
            ? 'Change the customer, items or discount. Payments are managed on the sale page.'
            : getRegion().clinic
              ? 'Tap products or scan barcodes, choose the customer, take payment and print the bill.'
              : 'Tap products, choose the customer, take payment and print the bill.'
        }
      />
      <PosForm key={sale.data?.id ?? 'new'} sale={sale.data} />
    </>
  );
}

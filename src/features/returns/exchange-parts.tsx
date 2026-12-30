import type { ColumnDef } from '@tanstack/react-table';
import { ArrowLeftRight, Check, Loader2, Plus, ReceiptText, Trash2, Undo2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Combobox } from '@/components/shared/combobox';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DataTable } from '@/components/shared/data-table';
import { DateRangeFilter, FilterSelect } from '@/components/shared/list-filters';
import { PageHeader } from '@/components/shared/page-header';
import { Panel } from '@/components/shared/panel';
import { PatientId } from '@/components/shared/patient-id';
import { RowActions } from '@/components/shared/row-actions';
import { StatusBadge, type Tone } from '@/components/shared/status-badge';
import { TruncatedText } from '@/components/shared/truncated-text';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useListState } from '@/hooks/use-list-state';
import { toastError } from '@/lib/api/errors';
import { useIdempotencyKey } from '@/lib/api/idempotency';
import { useAuth } from '@/lib/auth/auth-context';
import { useInWarehouse } from '@/lib/auth/branches';
import { branchStore } from '@/lib/auth/session';
import { formatDate, formatMoney, formatQuantity, isoDate } from '@/lib/format';
import { getRegion } from '@/lib/region';
import { useReceivingAccounts } from '@redux/features/appointments';
import { productsApi } from '@redux/features/catalog';
import {
  useCreateExchangeMutation,
  useDecideExchangeMutation,
  useGetExchangeableQuery,
  useGetExchangesQuery,
  useQuoteExchangeMutation,
  useRemoveExchangeMutation,
  type ExchangeQuote,
  type ExchangeStatus,
  type SaleExchange,
  type SaleExchangeable,
} from '@redux/features/returns';
import { useCanReplace } from './replacement-parts';

type Method = 'cash' | 'online';

const STATUS_LABELS: Record<ExchangeStatus, string> = {
  pending_approval: 'Waiting for approval',
  approved: 'Approved',
  rejected: 'Rejected',
};

const STATUS_TONES: Record<ExchangeStatus, Tone> = {
  pending_approval: 'warning',
  approved: 'success',
  rejected: 'danger',
};

const QTY_PATTERN = /^\d*(\.\d{0,3})?$/;

function ExchangeStatusBadge({ status }: { status: ExchangeStatus }) {
  return <StatusBadge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</StatusBadge>;
}

function settlementText(e: SaleExchange) {
  if (Number(e.settlement.extra) > 0) {
    const how = e.extraPayment
      ? ` (${e.extraPayment.method} · ${e.extraPayment.accountSheet?.accountName ?? ''})`
      : '';
    return `Patient pays ${formatMoney(e.settlement.extra)}${how}`;
  }
  if (Number(e.settlement.cashBack) > 0) return `Refund ${formatMoney(e.settlement.cashBack)} to the patient`;
  if (Number(e.difference) < 0) return `Difference of ${formatMoney(-Number(e.difference))} not refunded`;
  return 'Same value';
}

function MethodToggle({ value, onChange }: { value: Method; onChange: (next: Method) => void }) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      value={value}
      onValueChange={(next) => next && onChange(next as Method)}
    >
      <ToggleGroupItem value="cash" className="h-9 px-3">
        Cash
      </ToggleGroupItem>
      <ToggleGroupItem value="online" className="h-9 px-3">
        Online
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

function AccountSelect({
  method,
  value,
  onChange,
  id,
}: {
  method: Method;
  value: string;
  onChange: (next: string) => void;
  id: string;
}) {
  const accounts = useReceivingAccounts();
  const type = method === 'cash' ? 'cash' : 'bank';
  const options = (accounts.data ?? []).filter((a) => a.type === type);
  return (
    <Select value={value || undefined} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder={method === 'cash' ? 'Choose cash account' : 'Choose bank account'} />
      </SelectTrigger>
      <SelectContent>
        {options.map((a) => (
          <SelectItem key={a.id} value={a.id}>
            {a.accountName}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function LabelPicker({
  serials,
  chosen,
  needed,
  onChange,
}: {
  serials: string[];
  chosen: string[];
  needed: number;
  onChange: (next: string[]) => void;
}) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5">
      {serials.map((serial) => {
        const on = chosen.includes(serial);
        return (
          <button
            key={serial}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? chosen.filter((s) => s !== serial) : [...chosen, serial])}
            className={
              on
                ? 'rounded-md border border-primary bg-primary-soft px-1.5 py-0.5 font-mono text-xs text-primary'
                : 'rounded-md border bg-muted/40 px-1.5 py-0.5 font-mono text-xs text-muted-foreground'
            }
          >
            {serial}
          </button>
        );
      })}
      <span className="text-xs text-muted-foreground">
        {chosen.length} picked{needed > 0 ? ` · at least ${needed}` : ''}
      </span>
    </div>
  );
}

interface GivenRow {
  key: number;
  productId: string;
  qty: string;
}

function useQuote(saleId: string, returned: { productId: string; qty: string }[], given: GivenRow[]) {
  const [quote, state] = useQuoteExchangeMutation();
  const [result, setResult] = useState<ExchangeQuote | null>(null);
  const ready =
    returned.length > 0 && given.length > 0 && given.every((g) => g.productId && Number(g.qty) > 0);
  const body = JSON.stringify({
    returned,
    given: given.map((g) => ({ productId: g.productId, qty: g.qty })),
  });
  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => {
      quote({ saleId, ...(JSON.parse(body) as Omit<Parameters<typeof quote>[0], 'saleId'>) })
        .unwrap()
        .then(setResult)
        .catch((error: unknown) => {
          setResult(null);
          toastError(error);
        });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [quote, saleId, body, ready]);
  return { quote: ready ? result : null, loading: state.isLoading };
}

function ExchangeDialog({
  saleId,
  invoiceNo,
  exchangeable,
  onClose,
}: {
  saleId: string;
  invoiceNo: string;
  exchangeable: SaleExchangeable;
  onClose: () => void;
}) {
  const [create, state] = useCreateExchangeMutation();
  const key = useIdempotencyKey();
  const products = productsApi.useOptions({});
  const [qty, setQty] = useState<Record<string, string>>({});
  const [labels, setLabels] = useState<Record<string, string[]>>({});
  const [given, setGiven] = useState<GivenRow[]>([{ key: 1, productId: '', qty: '1' }]);
  const [method, setMethod] = useState<Method>('cash');
  const [accountId, setAccountId] = useState('');
  const [extraMethod, setExtraMethod] = useState<Method>('cash');
  const [extraAccountId, setExtraAccountId] = useState('');
  const [senderBank, setSenderBank] = useState('');
  const [senderTitle, setSenderTitle] = useState('');
  const [senderNo, setSenderNo] = useState('');
  const [refundDifference, setRefundDifference] = useState(false);
  const [date, setDate] = useState(isoDate());
  const [note, setNote] = useState('');

  const items = exchangeable.items;
  const returned = items
    .filter((i) => Number(qty[i.productId] ?? 0) > 0)
    .map((i) => ({ productId: i.productId, qty: qty[i.productId]! }));
  const tooMany = items.find((i) => Number(qty[i.productId] ?? 0) > Number(i.exchangeable));
  const missingLabels = items.find(
    (i) =>
      i.trackSerials &&
      Number(qty[i.productId] ?? 0) > 0 &&
      ((labels[i.productId] ?? []).length > Number(qty[i.productId]) ||
        Number(qty[i.productId]) - (labels[i.productId] ?? []).length > Number(i.unlabelled)),
  );
  const { quote, loading: quoting } = useQuote(saleId, tooMany ? [] : returned, given);
  const difference = quote ? Number(quote.difference) : 0;
  const costlier = difference > 0;
  const cheaper = difference < 0;
  const productOptions = (products.data ?? []).map((p) => ({
    value: p.id,
    label: p.salePrice ? `${p.name} · ${formatMoney(p.salePrice)}` : p.name,
  }));
  const ready =
    Boolean(quote) &&
    !tooMany &&
    !missingLabels &&
    Boolean(accountId) &&
    Boolean(date) &&
    Boolean(note.trim()) &&
    (!costlier || Boolean(extraAccountId));

  const submit = () =>
    create({
      saleId,
      idempotencyKey: key.key,
      date,
      note: note.trim(),
      returned: returned.map((r) => ({
        ...r,
        ...(labels[r.productId]?.length ? { serials: labels[r.productId] } : {}),
      })),
      given: given.map((g) => ({ productId: g.productId, qty: g.qty })),
      method,
      accountSheetId: accountId,
      ...(cheaper ? { refundDifference } : {}),
      ...(costlier
        ? {
            extraPayment: {
              method: extraMethod,
              accountSheetId: extraAccountId,
              ...(extraMethod === 'online'
                ? {
                    senderBank: senderBank.trim() || null,
                    senderAccountTitle: senderTitle.trim() || null,
                    senderAccountNo: senderNo.trim() || null,
                  }
                : {}),
            },
          }
        : {}),
    })
      .unwrap()
      .then((created) => {
        key.renew();
        toast.success(`${created.exchangeNo} sent to the Super Admin for approval`);
        onClose();
      })
      .catch(toastError);

  return (
    <Dialog open onOpenChange={(open) => !open && !state.isLoading && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Exchange · {invoiceNo}</DialogTitle>
          <DialogDescription>
            The patient sends products back and gets other products instead. After the Super Admin approves, a
            return and a new online sale are made, and the money moves from the old sale to the new one.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <div className="space-y-2">
            <Label>Sent back</Label>
            <div className="overflow-hidden rounded-lg border">
              <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_5.5rem_6rem] gap-2 bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground">
                <span>Product</span>
                <span className="text-right">Can send</span>
                <span className="text-right">Price paid</span>
                <span>Qty</span>
              </div>
              {items.map((item) => (
                <div key={item.productId} className="border-t px-3 py-2 text-sm">
                  <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_5.5rem_6rem] items-center gap-2">
                    <span className="truncate font-medium">{item.name}</span>
                    <span className="text-right tabular-nums">{formatQuantity(item.exchangeable)}</span>
                    <span className="text-right tabular-nums">{formatMoney(item.unitPrice)}</span>
                    {Number(item.exchangeable) === 0 ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <Input
                        aria-label={`Send back ${item.name}`}
                        inputMode="decimal"
                        className="h-8"
                        value={qty[item.productId] ?? ''}
                        onChange={(e) =>
                          QTY_PATTERN.test(e.target.value) &&
                          setQty((current) => ({ ...current, [item.productId]: e.target.value }))
                        }
                      />
                    )}
                  </div>
                  {item.trackSerials && item.serials.length > 0 && Number(qty[item.productId] ?? 0) > 0 ? (
                    <LabelPicker
                      serials={item.serials}
                      chosen={labels[item.productId] ?? []}
                      needed={Math.max(Number(qty[item.productId]) - Number(item.unlabelled), 0)}
                      onChange={(next) => setLabels((current) => ({ ...current, [item.productId]: next }))}
                    />
                  ) : null}
                </div>
              ))}
            </div>
            {tooMany ? (
              <p className="text-sm text-destructive">
                {tooMany.name}: at most {formatQuantity(tooMany.exchangeable)} can be sent back.
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label>Sent instead</Label>
            <div className="space-y-2">
              {given.map((row) => (
                <div key={row.key} className="grid grid-cols-[minmax(0,1fr)_6rem_2.25rem] items-center gap-2">
                  <Combobox
                    aria-label="New product"
                    value={row.productId || null}
                    options={productOptions}
                    loading={products.isLoading}
                    placeholder="Choose product"
                    searchPlaceholder="Search products…"
                    onChange={(value) =>
                      setGiven((rows) =>
                        rows.map((r) => (r.key === row.key ? { ...r, productId: value ?? '' } : r)),
                      )
                    }
                  />
                  <Input
                    aria-label="Quantity"
                    inputMode="decimal"
                    className="h-9"
                    value={row.qty}
                    onChange={(e) =>
                      QTY_PATTERN.test(e.target.value) &&
                      setGiven((rows) =>
                        rows.map((r) => (r.key === row.key ? { ...r, qty: e.target.value } : r)),
                      )
                    }
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove product"
                    disabled={given.length === 1}
                    onClick={() => setGiven((rows) => rows.filter((r) => r.key !== row.key))}
                  >
                    <X />
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setGiven((rows) => [
                    ...rows,
                    { key: Math.max(...rows.map((r) => r.key)) + 1, productId: '', qty: '1' },
                  ])
                }
              >
                <Plus />
                Add product
              </Button>
            </div>
          </div>

          <div className="grid gap-2 rounded-lg border bg-muted/30 p-3 text-sm sm:grid-cols-3">
            <div>
              <div className="text-xs text-muted-foreground">Sent back</div>
              <div className="font-medium tabular-nums">{quote ? formatMoney(quote.returnedValue) : '—'}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">New products</div>
              <div className="font-medium tabular-nums">{quote ? formatMoney(quote.givenValue) : '—'}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Difference</div>
              <div className="font-medium tabular-nums">
                {quoting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : quote ? (
                  costlier ? (
                    `Patient pays ${formatMoney(difference)}`
                  ) : cheaper ? (
                    `${formatMoney(-difference)} less`
                  ) : (
                    'Same value'
                  )
                ) : (
                  '—'
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Method</Label>
              <MethodToggle
                value={method}
                onChange={(next) => {
                  setMethod(next);
                  setAccountId('');
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="exchange-account">Account</Label>
              <AccountSelect
                id="exchange-account"
                method={method}
                value={accountId}
                onChange={setAccountId}
              />
              <p className="text-xs text-muted-foreground">
                The old sale is refunded from it and the new sale is paid into it, so no money moves.
              </p>
            </div>
          </div>

          {cheaper ? (
            <div className="flex items-start gap-2 rounded-lg border p-3">
              <Checkbox
                id="exchange-refund-difference"
                checked={refundDifference}
                onCheckedChange={(value) => setRefundDifference(value === true)}
              />
              <div className="space-y-1">
                <Label htmlFor="exchange-refund-difference">
                  Refund the difference ({formatMoney(-difference)}) to the patient
                </Label>
                <p className="text-xs text-muted-foreground">
                  Paid from the account above. Leave it unticked to keep the difference.
                </p>
              </div>
            </div>
          ) : null}

          {costlier ? (
            <div className="space-y-3 rounded-lg border p-3">
              <p className="text-sm font-medium">Patient pays the difference: {formatMoney(difference)}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Method</Label>
                  <MethodToggle
                    value={extraMethod}
                    onChange={(next) => {
                      setExtraMethod(next);
                      setExtraAccountId('');
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="exchange-extra-account">Received in</Label>
                  <AccountSelect
                    id="exchange-extra-account"
                    method={extraMethod}
                    value={extraAccountId}
                    onChange={setExtraAccountId}
                  />
                </div>
              </div>
              {extraMethod === 'online' ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    placeholder="Sender bank"
                    value={senderBank}
                    onChange={(e) => setSenderBank(e.target.value)}
                  />
                  <Input
                    placeholder="Account title"
                    value={senderTitle}
                    onChange={(e) => setSenderTitle(e.target.value)}
                  />
                  <Input
                    placeholder="Account no"
                    value={senderNo}
                    onChange={(e) => setSenderNo(e.target.value)}
                  />
                </div>
              ) : null}
              <p className="text-xs text-muted-foreground">
                This payment waits for the payment approver on the new sale. A screenshot can be added there.
              </p>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <div className="space-y-2">
              <Label htmlFor="exchange-date">Date</Label>
              <Input id="exchange-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="exchange-note">
                Note <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="exchange-note"
                rows={2}
                value={note}
                placeholder="e.g. patient wants another product instead"
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={state.isLoading}>
            Cancel
          </Button>
          <Button disabled={state.isLoading || !ready} onClick={() => void submit()}>
            {state.isLoading ? <Loader2 className="animate-spin" /> : <ArrowLeftRight />}
            Send for approval
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DecideDialog({
  exchange,
  approve,
  onClose,
}: {
  exchange: SaleExchange;
  approve: boolean;
  onClose: () => void;
}) {
  const [decide, state] = useDecideExchangeMutation();
  const [note, setNote] = useState('');
  const missing = !approve && !note.trim();
  return (
    <Dialog open onOpenChange={(open) => !open && !state.isLoading && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {approve ? 'Approve' : 'Reject'} {exchange.exchangeNo}?
          </DialogTitle>
          <DialogDescription>
            {approve
              ? `A return of the products sent back (refund ${formatMoney(exchange.settlement.refund)}) and a new online sale of ${formatMoney(exchange.givenValue)} are made. ${settlementText(exchange)}.`
              : 'Nothing changes in the sale, the stock or the accounts.'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="exchange-decision">{approve ? 'Note (optional)' : 'Why is it rejected?'}</Label>
          <Textarea id="exchange-decision" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={state.isLoading}>
            Cancel
          </Button>
          <Button
            variant={approve ? 'default' : 'destructive'}
            disabled={state.isLoading || missing}
            onClick={() =>
              decide({ exchangeId: exchange.id, approve, note: note.trim() || null })
                .unwrap()
                .then((r) => {
                  toast.success(
                    approve
                      ? `${r.exchangeNo} approved: ${r.returnNo} and ${r.newInvoiceNo} made`
                      : `${r.exchangeNo} rejected`,
                  );
                  onClose();
                })
                .catch(toastError)
            }
          >
            {state.isLoading ? <Loader2 className="animate-spin" /> : approve ? <Check /> : <X />}
            {approve ? 'Approve' : 'Reject'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RemoveDialog({ exchange, onClose }: { exchange: SaleExchange; onClose: () => void }) {
  const [remove] = useRemoveExchangeMutation();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Delete ${exchange.exchangeNo}?`}
      description="It was not approved yet, so nothing changes."
      confirmLabel="Delete"
      destructive
      onConfirm={() =>
        remove(exchange.id)
          .unwrap()
          .then(() => {
            toast.success('Exchange deleted');
            onClose();
          })
          .catch(toastError)
      }
    />
  );
}

type Action = { kind: 'approve' | 'reject' | 'remove'; exchange: SaleExchange };

function ActionDialogs({ action, onClose }: { action: Action | null; onClose: () => void }) {
  if (!action) return null;
  if (action.kind === 'remove') return <RemoveDialog exchange={action.exchange} onClose={onClose} />;
  return <DecideDialog exchange={action.exchange} approve={action.kind === 'approve'} onClose={onClose} />;
}

function ItemList({ title, items }: { title: string; items: SaleExchange['returned'] }) {
  return (
    <div>
      <div className="text-xs font-medium text-muted-foreground">{title}</div>
      <ul className="mt-1 space-y-0.5 text-sm">
        {items.map((item) => (
          <li key={item.id} className="flex justify-between gap-2">
            <span className="truncate">
              {item.product?.name} <span className="text-muted-foreground">× {formatQuantity(item.qty)}</span>
            </span>
            <span className="tabular-nums">{formatMoney(item.total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ExchangeCard({
  exchange: e,
  onAction,
}: {
  exchange: SaleExchange;
  onAction: (action: Action) => void;
}) {
  const { isSuperAdmin } = useAuth();
  const canReplace = useCanReplace();
  const waiting = e.status === 'pending_approval';
  return (
    <li className="rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{e.exchangeNo}</span>
        <ExchangeStatusBadge status={e.status} />
      </div>
      <div className="mt-1 text-xs text-muted-foreground">
        {formatDate(e.date)}
        {e.saleReturnId ? (
          <>
            {' · '}
            <Link to={`/returns/${e.saleReturnId}`} className="text-primary hover:underline">
              {e.returnNo}
            </Link>
          </>
        ) : null}
        {e.newSaleId ? (
          <>
            {' · new sale '}
            <Link to={`/sales/${e.newSaleId}`} className="text-primary hover:underline">
              {e.newInvoiceNo}
            </Link>
          </>
        ) : null}
      </div>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <ItemList title="Sent back" items={e.returned} />
        <ItemList title="Sent instead" items={e.given} />
      </div>
      <p className="mt-2 text-sm font-medium">{settlementText(e)}</p>
      <p className="mt-1 text-xs whitespace-pre-wrap text-muted-foreground">{e.note}</p>
      {e.decisionNote ? (
        <p
          className={
            e.status === 'rejected'
              ? 'mt-2 text-xs whitespace-pre-wrap text-destructive'
              : 'mt-2 text-xs whitespace-pre-wrap text-muted-foreground'
          }
        >
          Super Admin: {e.decisionNote}
        </p>
      ) : null}
      {waiting && (isSuperAdmin || canReplace) ? (
        <div className="mt-3 flex flex-wrap gap-2 print:hidden">
          {isSuperAdmin ? (
            <>
              <Button size="sm" onClick={() => onAction({ kind: 'approve', exchange: e })}>
                <Check />
                Approve
              </Button>
              <Button size="sm" variant="outline" onClick={() => onAction({ kind: 'reject', exchange: e })}>
                <X />
                Reject
              </Button>
            </>
          ) : null}
          {canReplace ? (
            <Button size="sm" variant="ghost" onClick={() => onAction({ kind: 'remove', exchange: e })}>
              <Trash2 />
              Delete
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function SaleExchangesPanel({ sale }: { sale: { id: string; invoiceNo: string; saleType: string } }) {
  const canReplace = useCanReplace();
  const online = sale.saleType === 'online' && getRegion().clinic;
  const query = useGetExchangesQuery(
    { saleId: sale.id, pageSize: 100, sort: 'exchangeNo' },
    { skip: !online },
  );
  const exchangeable = useGetExchangeableQuery(sale.id, { skip: !online || !canReplace });
  const [creating, setCreating] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  if (!online) return null;
  const list = query.data?.data ?? [];
  const canCreate =
    canReplace &&
    Boolean(exchangeable.data?.allowed) &&
    (exchangeable.data?.items ?? []).some((i) => Number(i.exchangeable) > 0);
  return (
    <Panel
      title="Exchanges"
      description="Products sent back for other products. The Super Admin approves; then a return and a new sale are made."
      actions={
        canCreate ? (
          <Button size="sm" variant="outline" className="print:hidden" onClick={() => setCreating(true)}>
            <ArrowLeftRight />
            Exchange
          </Button>
        ) : null
      }
    >
      {query.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.length === 0 ? (
        <p className="text-sm text-muted-foreground">No exchange.</p>
      ) : (
        <ul className="space-y-3">
          {list.map((e) => (
            <ExchangeCard key={e.id} exchange={e} onAction={setAction} />
          ))}
        </ul>
      )}
      {creating && exchangeable.data ? (
        <ExchangeDialog
          saleId={sale.id}
          invoiceNo={sale.invoiceNo}
          exchangeable={exchangeable.data}
          onClose={() => setCreating(false)}
        />
      ) : null}
      <ActionDialogs action={action} onClose={() => setAction(null)} />
    </Panel>
  );
}

function ExchangesTable() {
  const navigate = useNavigate();
  const { isSuperAdmin } = useAuth();
  const canReplace = useCanReplace();
  const list = useListState({ defaultSort: '-createdAt' });
  const query = useGetExchangesQuery(list.query);
  const [action, setAction] = useState<Action | null>(null);
  const inWarehouse = useInWarehouse();
  const openSale = (e: SaleExchange, id = e.saleId) => {
    if (inWarehouse) branchStore.setViewBranch(e.branchId);
    void navigate(`/sales/${id}`);
  };
  const products = (items: SaleExchange['returned']) =>
    items.map((i) => `${i.product?.name ?? ''} × ${Number(i.qty)}`).join(', ');

  const columns: ColumnDef<SaleExchange, unknown>[] = [
    {
      id: 'exchangeNo',
      header: 'Exchange no',
      accessorKey: 'exchangeNo',
      meta: { sortKey: 'exchangeNo', hideable: false },
      cell: ({ row }) => <span className="font-medium">{row.original.exchangeNo}</span>,
    },
    {
      id: 'date',
      header: 'Date',
      accessorKey: 'date',
      meta: { sortKey: 'date' },
      cell: ({ row }) => formatDate(row.original.date),
    },
    {
      id: 'patient',
      header: 'Patient',
      accessorFn: (e) => e.sale?.patient?.name ?? '',
      cell: ({ row }) => (
        <div>
          <div className="flex items-center gap-1.5">
            <TruncatedText text={row.original.sale?.patient?.name} className="font-medium" />
            <PatientId no={row.original.sale?.patient?.patientNo} className="text-xs" />
          </div>
          <div className="text-xs text-muted-foreground">{row.original.sale?.patient?.phone}</div>
        </div>
      ),
    },
    { id: 'returned', header: 'Sent back', accessorFn: (e) => products(e.returned) },
    { id: 'given', header: 'Sent instead', accessorFn: (e) => products(e.given) },
    {
      id: 'difference',
      header: 'Difference',
      accessorFn: (e) => Number(e.difference),
      meta: { align: 'right' },
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.difference)}</span>,
    },
    { id: 'settlement', header: 'Money', accessorFn: settlementText },
    {
      id: 'status',
      header: 'Status',
      accessorFn: (e) => STATUS_LABELS[e.status],
      cell: ({ row }) => <ExchangeStatusBadge status={row.original.status} />,
    },
    {
      id: 'actions',
      header: '',
      meta: { align: 'right', hideable: false },
      cell: ({ row }) => {
        const e = row.original;
        const waiting = e.status === 'pending_approval';
        return (
          <RowActions
            actions={[
              ...(isSuperAdmin && waiting
                ? [
                    {
                      label: 'Approve',
                      icon: Check,
                      onSelect: () => setAction({ kind: 'approve', exchange: e }),
                    },
                    { label: 'Reject', icon: X, onSelect: () => setAction({ kind: 'reject', exchange: e }) },
                  ]
                : []),
              { label: 'Open sale', icon: ReceiptText, onSelect: () => openSale(e) },
              ...(e.newSaleId
                ? [{ label: 'Open new sale', icon: ReceiptText, onSelect: () => openSale(e, e.newSaleId!) }]
                : []),
              ...(e.saleReturnId
                ? [
                    {
                      label: 'Open return',
                      icon: Undo2,
                      onSelect: () => void navigate(`/returns/${e.saleReturnId}`),
                    },
                  ]
                : []),
              ...(canReplace && waiting
                ? [
                    {
                      label: 'Delete',
                      icon: Trash2,
                      destructive: true,
                      onSelect: () => setAction({ kind: 'remove', exchange: e }),
                    },
                  ]
                : []),
            ]}
          />
        );
      },
    },
  ];

  return (
    <>
      <DataTable
        columns={columns}
        data={query.data?.data}
        meta={query.data?.meta}
        list={list}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        searchPlaceholder="Exchange, invoice or patient"
        exportFileName="exchanges"
        onRowClick={(e) => openSale(e)}
        emptyTitle="No exchanges"
        emptyDescription="Open a dispatched online sale and use Exchange."
        toolbar={
          <>
            <FilterSelect
              list={list}
              name="status"
              allLabel="All statuses"
              className="w-48"
              options={(Object.keys(STATUS_LABELS) as ExchangeStatus[]).map((value) => ({
                value,
                label: STATUS_LABELS[value],
              }))}
            />
            <DateRangeFilter list={list} />
          </>
        }
      />
      <ActionDialogs action={action} onClose={() => setAction(null)} />
    </>
  );
}

export function ExchangesPage() {
  return (
    <>
      <PageHeader
        title="Exchanges"
        description="Online orders where the patient sends products back for other products. The Super Admin approves each one."
      />
      <ExchangesTable />
    </>
  );
}

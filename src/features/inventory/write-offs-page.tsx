import type { ColumnDef } from '@tanstack/react-table';
import { Check, Loader2, PackageX, Plus, Send, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { BarcodeScanInput } from '@/components/shared/barcode-scan-input';
import { Combobox } from '@/components/shared/combobox';
import { DataTable } from '@/components/shared/data-table';
import { useListState, useResetPageOn } from '@/hooks/use-list-state';
import { MoneyInput } from '@/components/shared/money-input';
import { PageHeader } from '@/components/shared/page-header';
import { DetailList } from '@/components/shared/panel';
import { StatusBadge, type Tone } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { ROLE_LABELS } from '@/features/staff/constants';
import { toastError } from '@/lib/api/errors';
import type { Role } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDate, formatDateTime, formatQuantity } from '@/lib/format';
import { findItemBySerial, useBatches, type ProductBatch } from '@redux/features/inventory';
import { TraceNumber } from '@/features/trace/trace-page';
import { DateRangePicker } from '@/components/shared/date-range-picker';
import { useBranchOptions } from '@/lib/auth/branches';
import { productsApi } from '@redux/features/catalog';
import {
  useDecideWriteOffMutation,
  usePendingWriteOffCount,
  useReportWriteOffsMutation,
  useWriteOffsPage,
  type WriteOffReason,
  type WriteOffRecord,
} from '@redux/features/stock-requests';
import { WRITE_OFF_LABELS } from './constants';
import { ITEM_STATUS } from '@/features/inventory/item-status';

const REASON_TONES: Record<WriteOffReason, Tone> = {
  expired: 'warning',
  damaged: 'danger',
  lost: 'danger',
  adjustment: 'neutral',
};

const STATUS_TONES: Record<WriteOffRecord['status'], Tone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'neutral',
};

const STATUS_LABELS: Record<WriteOffRecord['status'], string> = {
  pending: 'Waiting for approval',
  approved: 'Approved, stock out',
  rejected: 'Rejected',
};

const REASONS: WriteOffReason[] = ['damaged', 'lost'];

const pastExpiry = (expiryDate: string | null | undefined) =>
  Boolean(expiryDate && expiryDate < new Date().toISOString().slice(0, 10));

interface Line {
  key: number;
  batchId: string;
  label: string;
  available: string;
  qty: string;
  reason: WriteOffReason;
  expired: boolean;
  note: string;
  serials: string[];
}

function ReportSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { isSuperAdmin } = useAuth();
  const [report, reportState] = useReportWriteOffsMutation();
  const [search, setSearch] = useState('');
  const batches = useBatches({ pageSize: 50, inStockOnly: 'true', ...(search ? { search } : {}) }, open);
  const [lines, setLines] = useState<Line[]>([]);
  const [nextKey, setNextKey] = useState(1);
  const options = ((batches.data?.data ?? []) as ProductBatch[])
    .filter((b) => !lines.some((l) => l.batchId === b.id))
    .map((b) => ({
      value: b.id,
      label: `${b.productName} · ${b.batchNo}`,
      hint: `${formatQuantity(b.quantity)} ${b.unit}${b.expiryDate ? ` · expires ${formatDate(b.expiryDate)}` : ''}`,
    }));
  const update = (key: number, change: Partial<Line>) =>
    setLines((current) => current.map((l) => (l.key === key ? { ...l, ...change } : l)));
  const addLine = (line: Omit<Line, 'key'>) => {
    setLines((current) => [...current, { ...line, key: nextKey }]);
    setNextKey((k) => k + 1);
  };
  const ready = lines.length > 0 && lines.every((l) => Number(l.qty) > 0);

  const close = (value: boolean) => {
    if (!value) setLines([]);
    onOpenChange(value);
  };

  const scan = async (code: string) => {
    try {
      const piece = await findItemBySerial(code);
      if (piece.status !== 'in_stock') {
        toast.error(`${piece.serial} is ${ITEM_STATUS[piece.status].label.toLowerCase()}`);
        return;
      }
      if (!piece.batchId) {
        toast.error(`${piece.serial} has no batch`);
        return;
      }
      if (lines.some((l) => l.serials.includes(piece.serial))) {
        toast.error(`${piece.serial} is already on the list`);
        return;
      }
      const existing = lines.find((l) => l.batchId === piece.batchId);
      if (existing) {
        const serials = [...existing.serials, piece.serial];
        update(existing.key, { serials, qty: String(serials.length) });
      } else {
        addLine({
          batchId: piece.batchId,
          label: `${piece.productName} · ${piece.batchNo ?? ''}`,
          available: '',
          qty: '1',
          reason: pastExpiry(piece.expiryDate) ? 'expired' : 'damaged',
          expired: pastExpiry(piece.expiryDate),
          note: '',
          serials: [piece.serial],
        });
      }
      toast.success(`${piece.serial} · ${piece.productName}`);
    } catch (error) {
      toastError(error);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(v) => !reportState.isLoading && close(v)}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-3xl">
        <SheetHeader>
          <SheetTitle>Report damaged or lost stock</SheetTitle>
          <SheetDescription>
            {isSuperAdmin
              ? 'Your report takes the stock out at once.'
              : 'Make the list and send it. The Super Admin approves each line; only then the stock leaves. Scanned labels are held so nobody sells or dispatches them.'}
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-4 px-4">
          <BarcodeScanInput onScan={scan} placeholder="Scan the DSM label of each piece" />
          <Combobox
            value={null}
            onChange={(value) => {
              const batch = ((batches.data?.data ?? []) as ProductBatch[]).find((b) => b.id === value);
              if (!batch) return;
              addLine({
                batchId: batch.id,
                label: `${batch.productName} · ${batch.batchNo}`,
                available: batch.quantity,
                qty: '',
                reason: batch.status === 'expired' ? 'expired' : 'damaged',
                expired: batch.status === 'expired',
                note: '',
                serials: [],
              });
            }}
            onSearchChange={setSearch}
            loading={batches.isFetching && !batches.data}
            options={options}
            placeholder="Or pick a batch without labels"
            aria-label="Pick a batch"
          />
          {lines.length ? (
            <ul className="divide-y rounded-lg border">
              {lines.map((line) => (
                <li key={line.key} className="space-y-2 px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="min-w-40 flex-1">
                      <div className="text-sm font-medium">{line.label}</div>
                      <div className="text-xs text-muted-foreground">
                        {line.serials.length
                          ? `${line.serials.length} labels: ${line.serials.join(', ')}`
                          : line.available
                            ? `${formatQuantity(line.available)} in stock`
                            : ''}
                      </div>
                    </div>
                    <MoneyInput
                      prefix=""
                      decimals={3}
                      placeholder="Qty"
                      aria-label={`${line.label} quantity`}
                      className="h-9 w-24 text-right"
                      value={line.qty}
                      readOnly={line.serials.length > 0}
                      onChange={(e) => update(line.key, { qty: e.target.value })}
                    />
                    <Select
                      value={line.reason}
                      onValueChange={(v) => update(line.key, { reason: v as WriteOffReason })}
                    >
                      <SelectTrigger size="sm" className="h-9 w-32" aria-label="Reason">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(line.expired ? (['expired', ...REASONS] as WriteOffReason[]) : REASONS).map((r) => (
                          <SelectItem key={r} value={r}>
                            {WRITE_OFF_LABELS[r]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground"
                      aria-label={`Remove ${line.label}`}
                      onClick={() => setLines((current) => current.filter((l) => l.key !== line.key))}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                  <Input
                    placeholder="What happened? (optional)"
                    className="h-8"
                    maxLength={500}
                    value={line.note}
                    onChange={(e) => update(line.key, { note: e.target.value })}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg border border-dashed px-3 py-8 text-center text-sm text-muted-foreground">
              Scan labels or pick batches to build the list.
            </p>
          )}
        </div>
        <SheetFooter>
          <Button variant="outline" onClick={() => close(false)} disabled={reportState.isLoading}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={!ready || reportState.isLoading}
            onClick={() =>
              report({
                items: lines.map((l) => ({
                  batchId: l.batchId,
                  qty: l.qty,
                  reason: l.reason,
                  note: l.note.trim() || null,
                  ...(l.serials.length ? { serials: l.serials } : {}),
                })),
              })
                .unwrap()
                .then((rows) => {
                  toast.success(
                    isSuperAdmin
                      ? `${rows.length} written off`
                      : `${rows.length} ${rows.length === 1 ? 'line' : 'lines'} sent to the Super Admin`,
                  );
                  close(false);
                })
                .catch(toastError)
            }
          >
            {reportState.isLoading ? <Loader2 className="animate-spin" /> : <Send />}
            {isSuperAdmin ? 'Write off' : 'Send for approval'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function DecideDialog({
  decision,
  onClose,
}: {
  decision: { record: WriteOffRecord; approve: boolean } | null;
  onClose: () => void;
}) {
  const [decide, decideState] = useDecideWriteOffMutation();
  const [note, setNote] = useState('');
  if (!decision) return null;
  const { record, approve } = decision;
  return (
    <Dialog open onOpenChange={(open) => !open && !decideState.isLoading && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {approve ? 'Approve' : 'Reject'} {record.writeOffNo}
          </DialogTitle>
          <DialogDescription>
            {formatQuantity(record.qty)} {record.unit} {record.productName}
            {record.batchNo ? ` (batch ${record.batchNo})` : ''} at {record.branch.name},{' '}
            {WRITE_OFF_LABELS[record.reason].toLowerCase()}.{' '}
            {approve ? 'The stock leaves the inventory now.' : 'Held labels go back to stock.'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="write-off-decision">Note (optional)</Label>
          <Textarea
            id="write-off-decision"
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={decideState.isLoading}>
            Cancel
          </Button>
          <Button
            variant={approve ? 'destructive' : 'default'}
            disabled={decideState.isLoading}
            onClick={() =>
              decide({ id: record.id, approve, note: note.trim() || null })
                .unwrap()
                .then(() => {
                  toast.success(`${record.writeOffNo} ${approve ? 'approved' : 'rejected'}`);
                  onClose();
                })
                .catch(toastError)
            }
          >
            {decideState.isLoading ? <Loader2 className="animate-spin" /> : approve ? <Check /> : <X />}
            {approve ? 'Approve' : 'Reject'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const personOf = (p: WriteOffRecord['createdBy']) =>
  p ? `${p.name}${ROLE_LABELS[p.role as Role] ? ` · ${ROLE_LABELS[p.role as Role]}` : ''}` : '—';

function WriteOffSheet({
  record,
  canDecide,
  onOpenChange,
  onDecide,
}: {
  record: WriteOffRecord | null;
  canDecide: boolean;
  onOpenChange: (open: boolean) => void;
  onDecide: (record: WriteOffRecord, approve: boolean) => void;
}) {
  return (
    <Sheet open={Boolean(record)} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        {record ? (
          <>
            <SheetHeader>
              <SheetTitle className="font-mono">{record.writeOffNo}</SheetTitle>
              <SheetDescription>
                {record.productName} · −{formatQuantity(record.qty)} {record.unit}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-6 px-4 pb-6">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone={STATUS_TONES[record.status]}>{STATUS_LABELS[record.status]}</StatusBadge>
                <StatusBadge tone={REASON_TONES[record.reason]}>
                  {WRITE_OFF_LABELS[record.reason]}
                </StatusBadge>
              </div>
              <DetailList
                items={[
                  { label: 'Date', value: formatDate(record.date) },
                  { label: 'Branch', value: record.branch.name },
                  { label: 'Product', value: record.productName },
                  { label: 'Quantity', value: `${formatQuantity(record.qty)} ${record.unit}` },
                  { label: 'Batch', value: record.batchNo ?? 'No batch' },
                  { label: 'Expiry', value: record.expiryDate ? formatDate(record.expiryDate) : '—' },
                  { label: 'Reported by', value: personOf(record.createdBy) },
                  { label: 'Why', value: WRITE_OFF_LABELS[record.reason] },
                ]}
              />
              {record.note ? (
                <div className="space-y-1">
                  <h3 className="text-xs text-muted-foreground">Note</h3>
                  <p className="text-sm whitespace-pre-wrap">{record.note}</p>
                </div>
              ) : null}
              {record.serials.length ? (
                <div className="space-y-2">
                  <h3 className="text-xs text-muted-foreground">Labels ({record.serials.length})</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {record.serials.map((serial) => (
                      <TraceNumber
                        key={serial}
                        number={serial}
                        className="rounded-md border bg-muted/40 px-2 py-0.5 font-mono text-xs hover:underline"
                      />
                    ))}
                  </div>
                </div>
              ) : null}
              {record.decidedBy ? (
                <div className="space-y-3 rounded-lg border p-3">
                  <h3 className="text-sm font-semibold">Decision</h3>
                  <DetailList
                    items={[
                      { label: 'By', value: personOf(record.decidedBy) },
                      { label: 'On', value: record.decidedAt ? formatDateTime(record.decidedAt) : '—' },
                    ]}
                  />
                  {record.decisionNote ? (
                    <p className="text-sm whitespace-pre-wrap text-muted-foreground">{record.decisionNote}</p>
                  ) : null}
                </div>
              ) : null}
              {canDecide && record.status === 'pending' ? (
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="destructive" onClick={() => onDecide(record, true)}>
                    <Check />
                    Approve
                  </Button>
                  <Button variant="outline" onClick={() => onDecide(record, false)}>
                    <X />
                    Reject
                  </Button>
                </div>
              ) : null}
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

export function WriteOffsPage() {
  const { isSuperAdmin, can, me } = useAuth();
  const canReport = can('stock.update') || me?.role === 'dispatcher' || me?.role === 'warehouse_keeper';
  const paging = useListState();
  const [status, setStatus] = useState<WriteOffRecord['status'] | 'all'>('all');
  const [search, setSearch] = useState('');
  const [reporting, setReporting] = useState(false);
  const [decision, setDecision] = useState<{ record: WriteOffRecord; approve: boolean } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reason, setReason] = useState<WriteOffReason | 'all'>('all');
  const [productId, setProductId] = useState('all');
  const [branchId, setBranchId] = useState('all');
  const [range, setRange] = useState<{ from?: string; to?: string }>({});
  const products = productsApi.useOptions();
  const branches = useBranchOptions(isSuperAdmin);
  const pending = usePendingWriteOffCount(isSuperAdmin);
  const filters = {
    ...(status === 'all' ? {} : { status }),
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(reason === 'all' ? {} : { reason }),
    ...(productId === 'all' ? {} : { productId }),
    ...(branchId === 'all' ? {} : { branchId }),
    ...(range.from ? { from: range.from } : {}),
    ...(range.to ? { to: range.to } : {}),
  };
  useResetPageOn(paging.setPage, JSON.stringify(filters));
  const list = useWriteOffsPage(filters, { page: paging.page, pageSize: paging.pageSize });

  const selected = list.data?.data.find((r) => r.id === selectedId) ?? null;

  const columns: ColumnDef<WriteOffRecord, unknown>[] = [
    {
      id: 'writeOffNo',
      header: 'Write-off no',
      accessorKey: 'writeOffNo',
      cell: ({ row }) => <TraceNumber number={row.original.writeOffNo} />,
    },
    {
      id: 'date',
      header: 'Date',
      accessorKey: 'date',
      cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.date)}</span>,
    },
    ...(isSuperAdmin
      ? ([
          {
            id: 'branch',
            header: 'Branch',
            accessorFn: (r) => r.branch.code,
            cell: ({ row }) => (
              <span
                title={row.original.branch.name}
                className="rounded-md bg-primary-soft px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-primary-soft-foreground"
              >
                {row.original.branch.code}
              </span>
            ),
          },
        ] as ColumnDef<WriteOffRecord, unknown>[])
      : []),
    {
      id: 'product',
      header: 'Product',
      accessorKey: 'productName',
      cell: ({ row }) => <span className="font-medium">{row.original.productName}</span>,
    },
    {
      id: 'qty',
      header: 'Qty',
      accessorFn: (r) => -Number(r.qty),
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="text-destructive tabular-nums">
          −{formatQuantity(row.original.qty)} {row.original.unit}
        </span>
      ),
    },
    {
      id: 'reason',
      header: 'Why',
      accessorFn: (r) => WRITE_OFF_LABELS[r.reason],
      cell: ({ row }) => (
        <StatusBadge tone={REASON_TONES[row.original.reason]}>
          {WRITE_OFF_LABELS[row.original.reason]}
        </StatusBadge>
      ),
    },
    {
      id: 'serials',
      header: 'Labels',
      accessorFn: (r) => r.serials.join(', '),
      cell: ({ row }) =>
        row.original.serials.length ? (
          <span className="font-mono text-xs" title={row.original.serials.join(', ')}>
            {row.original.serials.slice(0, 3).join(', ')}
            {row.original.serials.length > 3 ? ` +${row.original.serials.length - 3}` : ''}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: 'createdBy',
      header: 'Reported by',
      accessorFn: (r) => r.createdBy?.name ?? '',
      cell: ({ row }) => <span className="whitespace-nowrap">{row.original.createdBy?.name ?? '—'}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      accessorFn: (r) => STATUS_LABELS[r.status],
      cell: ({ row }) => {
        const r = row.original;
        if (isSuperAdmin && r.status === 'pending') {
          return (
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant="destructive"
                onClick={(e) => {
                  e.stopPropagation();
                  setDecision({ record: r, approve: true });
                }}
              >
                <Check />
                Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  setDecision({ record: r, approve: false });
                }}
              >
                <X />
                Reject
              </Button>
            </div>
          );
        }
        return <StatusBadge tone={STATUS_TONES[r.status]}>{STATUS_LABELS[r.status]}</StatusBadge>;
      },
    },
  ];

  return (
    <>
      <PageHeader
        title="Write-offs"
        description={
          isSuperAdmin
            ? 'Expired, damaged or lost stock the branches reported. Approve to take it out of the inventory, or reject to put held labels back.'
            : 'Report expired, damaged or lost stock. It leaves the inventory only after the Super Admin approves; held labels cannot be sold or dispatched.'
        }
        actions={
          canReport ? (
            <Button variant={isSuperAdmin ? 'outline' : 'default'} onClick={() => setReporting(true)}>
              {isSuperAdmin ? <PackageX /> : <Plus />}
              Report stock
            </Button>
          ) : null
        }
      />
      <DataTable
        columns={columns}
        data={list.data?.data}
        meta={list.data?.meta}
        list={paging}
        searchable={false}
        isLoading={list.isLoading}
        isFetching={list.isFetching}
        error={list.error}
        onRetry={() => void list.refetch()}
        getRowId={(r) => r.id}
        onRowClick={(r) => setSelectedId(r.id)}
        exportFileName="write-offs"
        emptyTitle="Nothing here"
        toolbar={
          <>
            <Tabs
              value={status}
              onValueChange={(v) => {
                setStatus(v as WriteOffRecord['status'] | 'all');
                paging.setPage(1);
              }}
            >
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="pending">Waiting{pending.data ? ` (${pending.data})` : ''}</TabsTrigger>
                <TabsTrigger value="approved">Approved</TabsTrigger>
                <TabsTrigger value="rejected">Rejected</TabsTrigger>
              </TabsList>
            </Tabs>
            <Input
              placeholder="Search product, batch or number"
              className="h-9 w-64"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Select value={reason} onValueChange={(v) => setReason(v as WriteOffReason | 'all')}>
              <SelectTrigger className="h-9 w-40" aria-label="Reason">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All reasons</SelectItem>
                {(['damaged', 'lost', 'adjustment'] as WriteOffReason[]).map((r) => (
                  <SelectItem key={r} value={r}>
                    {WRITE_OFF_LABELS[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={productId} onValueChange={setProductId}>
              <SelectTrigger className="h-9 w-48" aria-label="Product">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All products</SelectItem>
                {(products.data ?? []).map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isSuperAdmin ? (
              <Select value={branchId} onValueChange={setBranchId}>
                <SelectTrigger className="h-9 w-44" aria-label="Branch">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All branches</SelectItem>
                  {(branches.data ?? []).map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
            <DateRangePicker from={range.from} to={range.to} onChange={setRange} placeholder="All dates" />
          </>
        }
      />
      <ReportSheet open={reporting} onOpenChange={setReporting} />
      <WriteOffSheet
        record={selected}
        canDecide={isSuperAdmin}
        onOpenChange={(open) => !open && setSelectedId(null)}
        onDecide={(record, approve) => setDecision({ record, approve })}
      />
      <DecideDialog
        key={decision?.record.id ?? 'none'}
        decision={decision}
        onClose={() => setDecision(null)}
      />
    </>
  );
}

export function PendingWriteOffsBanner({ className }: { className?: string }) {
  const { isSuperAdmin } = useAuth();
  const pending = usePendingWriteOffCount(isSuperAdmin);
  if (!isSuperAdmin || !pending.data) return null;
  return (
    <Link
      to="/write-offs"
      className={`flex items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive-soft px-4 py-3 text-sm text-destructive-soft-foreground transition-colors hover:bg-destructive-soft/80 ${className ?? ''}`}
    >
      <span className="font-medium">
        {pending.data === 1 ? '1 write-off is' : `${pending.data} write-offs are`} waiting for your approval
      </span>
      <span className="font-semibold">Review</span>
    </Link>
  );
}

import type { ColumnDef } from '@tanstack/react-table';
import { useState } from 'react';
import { DataTable } from '@/components/shared/data-table';
import { DateRangeFilter, FilterCombobox, FilterSelect } from '@/components/shared/list-filters';
import { PageHeader } from '@/components/shared/page-header';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ROLE_LABELS } from '@/features/staff/constants';
import { useListState } from '@/hooks/use-list-state';
import type { Role } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useBranchOptions } from '@redux/features/branches';
import {
  useGetAuditLogFiltersQuery,
  useGetAuditLogsQuery,
  type AuditLogEntry,
  type AuditLogsQuery,
} from '@redux/features/audit-logs';

const TABS = [
  { value: 'all', label: 'All' },
  { value: 'chats', label: 'Chats' },
  { value: 'appointments', label: 'Appointments' },
  { value: 'clinical', label: 'Patients & clinical' },
  { value: 'sales', label: 'Sales' },
  { value: 'inventory', label: 'Inventory' },
  { value: 'finance', label: 'Finance' },
  { value: 'people', label: 'Staff & settings' },
  { value: 'other', label: 'Other' },
] as const;

const PAGE_SIZES = [20, 50, 100];

const humanize = (value: string) => value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

const roleLabel = (role: string) => ROLE_LABELS[role as Role] ?? humanize(role);

const ACTION_TONES: Record<string, string> = {
  create: 'bg-success-soft text-success-soft-foreground',
  update: 'bg-info-soft text-info-soft-foreground',
  delete: 'bg-destructive-soft text-destructive-soft-foreground',
  cancel: 'bg-destructive-soft text-destructive-soft-foreground',
  view: 'bg-muted text-muted-foreground',
};

function ActionBadge({ action }: { action: string }) {
  return (
    <span
      className={cn(
        'rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        ACTION_TONES[action] ?? 'bg-warning-soft text-warning-soft-foreground',
      )}
    >
      {humanize(action)}
    </span>
  );
}

function shown(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function Changes({ entry }: { entry: AuditLogEntry }) {
  const before = entry.before ?? {};
  const after = entry.after ?? {};
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
  if (keys.length === 0)
    return <p className="text-sm text-muted-foreground">No saved values for this entry.</p>;
  const both = Boolean(entry.before && entry.after);
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="border-b bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Field</th>
            {entry.before ? <th className="px-3 py-2 font-medium">Before</th> : null}
            {entry.after ? <th className="px-3 py-2 font-medium">After</th> : null}
          </tr>
        </thead>
        <tbody>
          {keys.map((key) => {
            const changed = both && shown(before[key]) !== shown(after[key]);
            return (
              <tr key={key} className={cn('border-b align-top last:border-0', changed && 'bg-warning-soft')}>
                <td className="px-3 py-2 font-medium whitespace-nowrap">{key}</td>
                {entry.before ? (
                  <td className="px-3 py-2 break-all text-muted-foreground">{shown(before[key])}</td>
                ) : null}
                {entry.after ? <td className="px-3 py-2 break-all">{shown(after[key])}</td> : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function EntrySheet({ entry, onClose }: { entry: AuditLogEntry | null; onClose: () => void }) {
  return (
    <Sheet open={Boolean(entry)} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
        {entry ? (
          <>
            <SheetHeader>
              <SheetTitle className="flex flex-wrap items-center gap-2">
                {humanize(entry.entity)} <ActionBadge action={entry.action} />
              </SheetTitle>
              <SheetDescription>{formatDateTime(entry.createdAt)}</SheetDescription>
            </SheetHeader>
            <div className="space-y-5 px-4 pb-6">
              <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted-foreground">By</dt>
                <dd>{entry.actor ? `${entry.actor.name} (${roleLabel(entry.actor.role)})` : 'System'}</dd>
                <dt className="text-muted-foreground">Branch</dt>
                <dd>{entry.branch ? `${entry.branch.name} · ${entry.branch.code}` : '—'}</dd>
                <dt className="text-muted-foreground">Record</dt>
                <dd>{entry.label ?? '—'}</dd>
                <dt className="text-muted-foreground">Record id</dt>
                <dd className="font-mono text-xs break-all">{entry.entityId ?? '—'}</dd>
                <dt className="text-muted-foreground">IP</dt>
                <dd className="tabular-nums">{entry.ip ?? '—'}</dd>
              </dl>
              <Changes entry={entry} />
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

const columns: ColumnDef<AuditLogEntry, unknown>[] = [
  {
    id: 'createdAt',
    header: 'When',
    accessorFn: (r) => formatDateTime(r.createdAt),
    cell: ({ row }) => (
      <span className="whitespace-nowrap tabular-nums">{formatDateTime(row.original.createdAt)}</span>
    ),
  },
  {
    id: 'actor',
    header: 'By',
    enableSorting: false,
    accessorFn: (r) => r.actor?.name ?? 'System',
    cell: ({ row }) =>
      row.original.actor ? (
        <div className="leading-tight">
          <div className="font-medium">{row.original.actor.name}</div>
          <div className="text-xs text-muted-foreground">{roleLabel(row.original.actor.role)}</div>
        </div>
      ) : (
        <span className="text-muted-foreground">System</span>
      ),
  },
  {
    id: 'action',
    header: 'Action',
    enableSorting: false,
    accessorFn: (r) => r.action,
    cell: ({ row }) => <ActionBadge action={row.original.action} />,
  },
  {
    id: 'entity',
    header: 'Record',
    enableSorting: false,
    accessorFn: (r) => `${humanize(r.entity)} ${r.label ?? ''}`,
    cell: ({ row }) => (
      <div className="leading-tight">
        <div className="font-medium">{humanize(row.original.entity)}</div>
        {row.original.label ? (
          <div className="text-xs text-muted-foreground">{row.original.label}</div>
        ) : null}
      </div>
    ),
  },
  {
    id: 'branch',
    header: 'Branch',
    enableSorting: false,
    accessorFn: (r) => r.branch?.code ?? '',
    cell: ({ row }) =>
      row.original.branch ? (
        <span title={row.original.branch.name} className="whitespace-nowrap">
          {row.original.branch.code}
        </span>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
];

export function AuditLogsPage() {
  const list = useListState({ defaultSort: '-createdAt' });
  const tab = list.filters.tab ?? 'all';
  const [open, setOpen] = useState<AuditLogEntry | null>(null);
  const logs = useGetAuditLogsQuery(list.query as AuditLogsQuery);
  const filters = useGetAuditLogFiltersQuery();
  const branches = useBranchOptions();

  return (
    <>
      <PageHeader
        title="Audit log"
        description="Who did what and when: views, changes and deletes across every branch. Click a row to see the saved values."
      />
      <Tabs
        value={tab}
        onValueChange={(value) =>
          list.setFilters({ tab: value === 'all' ? undefined : value, entity: undefined })
        }
        className="mb-4"
      >
        <TabsList className="h-auto flex-wrap">
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <DataTable
        columns={columns}
        data={logs.data?.data}
        meta={logs.data?.meta}
        list={list}
        pageSizes={PAGE_SIZES}
        isLoading={logs.isLoading}
        isFetching={logs.isFetching}
        error={logs.error}
        onRetry={() => void logs.refetch()}
        searchPlaceholder="Search number, name or id…"
        onRowClick={setOpen}
        getRowId={(r) => r.id}
        exportFileName="audit-log"
        emptyTitle="No audit entries"
        emptyDescription="Change the tab, dates or filters."
        toolbar={
          <>
            <DateRangeFilter list={list} placeholder="All dates" />
            <FilterSelect
              list={list}
              name="action"
              allLabel="Any action"
              className="w-36"
              options={(filters.data?.actions ?? []).map((a) => ({ value: a, label: humanize(a) }))}
            />
            <FilterCombobox
              list={list}
              name="entity"
              allLabel="Any record"
              className="w-44"
              options={(filters.data?.entities ?? []).map((e) => ({ value: e, label: humanize(e) }))}
            />
            <FilterCombobox
              list={list}
              name="actorId"
              allLabel="Anyone"
              className="w-44"
              options={(filters.data?.actors ?? []).map((a) => ({
                value: a.id,
                label: `${a.name} · ${roleLabel(a.role)}`,
              }))}
            />
            <FilterSelect
              list={list}
              name="branchId"
              allLabel="All branches"
              className="w-44"
              options={(branches.data ?? []).map((b) => ({ value: b.id, label: `${b.name} · ${b.code}` }))}
            />
          </>
        }
      />
      <EntrySheet entry={open} onClose={() => setOpen(null)} />
    </>
  );
}

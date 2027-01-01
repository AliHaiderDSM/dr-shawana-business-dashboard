import type { ColumnDef } from '@tanstack/react-table';
import { CalendarPlus, Eye, Hash, Pencil, Smartphone, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DataTable } from '@/components/shared/data-table';
import { DateRangeFilter } from '@/components/shared/list-filters';
import { PageHeader } from '@/components/shared/page-header';
import { RowActions } from '@/components/shared/row-actions';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { serialColumn } from '@/components/shared/serial-column';
import { useListState } from '@/hooks/use-list-state';
import { toastError } from '@/lib/api/errors';
import { getRegion } from '@/lib/region';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDate } from '@/lib/format';
import { ROLE_LABELS } from '@/features/staff/constants';
import { patientsApi, type Patient } from '@redux/features/patients';
import { PatientFormSheet } from './patient-form-sheet';

export function PatientsPage() {
  const clinic = getRegion().clinic;
  const person = clinic ? 'patient' : 'customer';
  const Person = clinic ? 'Patient' : 'Customer';
  const navigate = useNavigate();
  const { can, canBookAppointments } = useAuth();
  const [params, setParams] = useSearchParams();
  const baseList = useListState({ defaultSort: '-createdAt' });
  const withoutDates = (changes: Record<string, string | undefined>, searching: boolean) =>
    baseList.setFilters(
      searching && (baseList.filters.from || baseList.filters.to)
        ? { ...changes, from: undefined, to: undefined }
        : changes,
    );
  const list = {
    ...baseList,
    setSearchInput: (value: string) => {
      baseList.setSearchInput(value);
      if (value.trim() && (baseList.filters.from || baseList.filters.to)) withoutDates({}, true);
    },
  };
  const query = patientsApi.useList(list.query);
  const [remove] = patientsApi.useRemove();
  const [editing, setEditing] = useState<Patient | null>(null);
  const [open, setOpen] = useState(params.get('new') === '1');
  const [removing, setRemoving] = useState<Patient | null>(null);

  const openSheet = (patient: Patient | null) => {
    setEditing(patient);
    setOpen(true);
  };

  const closeSheet = (next: boolean) => {
    setOpen(next);
    if (!next && params.has('new')) {
      params.delete('new');
      setParams(params, { replace: true });
    }
  };

  const columns: ColumnDef<Patient, unknown>[] = [
    serialColumn<Patient>({
      ...list,
      total: query.data?.meta.total,
      newestFirst: list.sort === '-createdAt',
    }),
    {
      id: 'patientNo',
      header: `${Person} ID`,
      accessorKey: 'patientNo',
      meta: { sortKey: 'patientNo' },
      cell: ({ row }) => <span className="font-medium tabular-nums">#{row.original.patientNo}</span>,
    },
    {
      id: 'name',
      header: Person,
      accessorKey: 'name',
      meta: { sortKey: 'name', hideable: false },
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      id: 'phone',
      header: 'Phone',
      accessorKey: 'phone',
      cell: ({ row }) => <span className="tabular-nums">{row.original.phone}</span>,
    },
    {
      id: 'city',
      header: 'City',
      accessorKey: 'city',
      meta: { sortKey: 'city' },
    },
    {
      id: 'age',
      header: 'Age',
      accessorKey: 'age',
      meta: { align: 'right' },
      cell: ({ row }) => row.original.age ?? '—',
    },
    {
      id: 'enteredBy',
      header: 'Entered by',
      accessorFn: (p) => p.enteredBy?.name ?? '',
      cell: ({ row }) =>
        row.original.enteredBy ? (
          <div className="min-w-0">
            <div className="font-medium">{row.original.enteredBy.name}</div>
            <div className="text-xs text-muted-foreground">
              {ROLE_LABELS[row.original.enteredBy.role as keyof typeof ROLE_LABELS] ??
                row.original.enteredBy.role}
              {row.original.enteredBy.branchName ? ` · ${row.original.enteredBy.branchName}` : ''}
            </div>
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: 'createdAt',
      header: 'Added',
      accessorKey: 'createdAt',
      meta: { sortKey: 'createdAt' },
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
    {
      id: 'appUpdatedAt',
      header: 'Edited in app',
      accessorFn: (p) => (p.appUpdatedAt ? formatDate(p.appUpdatedAt) : ''),
      cell: ({ row }) =>
        row.original.appUpdatedAt ? (
          <StatusBadge tone="info" dot={false}>
            <Smartphone className="size-3" />
            {formatDate(row.original.appUpdatedAt)}
          </StatusBadge>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: 'actions',
      header: '',
      meta: { align: 'right', hideable: false },
      cell: ({ row }) => (
        <RowActions
          actions={[
            {
              label: 'Open profile',
              icon: Eye,
              onSelect: () => void navigate(`/patients/${row.original.id}`),
            },
            {
              label: 'Book appointment',
              icon: CalendarPlus,
              hidden: !canBookAppointments,
              onSelect: () => void navigate(`/appointments?new=1&patientId=${row.original.id}`),
            },
            {
              label: 'Edit',
              icon: Pencil,
              hidden: !can('patients.update'),
              onSelect: () => openSheet(row.original),
            },
            {
              label: 'Delete',
              icon: Trash2,
              destructive: true,
              separatorBefore: true,
              hidden: !can('patients.delete'),
              onSelect: () => setRemoving(row.original),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Customers"
        description={
          clinic
            ? 'Patients are shared by every branch. Search by phone first to avoid duplicates.'
            : 'Every customer who bought from you. Search by phone first to avoid duplicates.'
        }
        actions={
          can('patients.create') ? (
            <Button onClick={() => openSheet(null)}>
              <UserPlus />
              New {person}
            </Button>
          ) : null
        }
      />
      <DataTable
        columns={clinic ? columns : columns.filter((c) => c.id !== 'appUpdatedAt')}
        data={query.data?.data}
        meta={query.data?.meta}
        list={list}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        searchPlaceholder="Phone or name"
        inlineToolbar
        toolbar={
          <>
            <div className="relative">
              <Hash className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={list.filters.patientNo ?? ''}
                onChange={(e) => {
                  const patientNo = e.target.value.replace(/\D/g, '') || undefined;
                  withoutDates({ patientNo }, Boolean(patientNo));
                }}
                placeholder={`${Person} ID`}
                inputMode="numeric"
                className="h-9 w-40 pl-9 tabular-nums"
                aria-label={`Search by ${person} ID`}
              />
            </div>
            <DateRangeFilter list={list} placeholder="Registered on" />
          </>
        }
        exportFileName={`${person}s`}
        onRowClick={(p) => void navigate(`/patients/${p.id}`)}
        emptyTitle={`No ${person}s yet`}
        emptyDescription={
          clinic
            ? 'Patients are added here or while booking an appointment.'
            : 'Customers are added here or while adding a sale.'
        }
        emptyAction={
          can('patients.create') ? (
            <Button size="sm" onClick={() => openSheet(null)}>
              <UserPlus />
              Add {person}
            </Button>
          ) : null
        }
      />
      <PatientFormSheet
        patient={editing}
        open={open}
        onOpenChange={closeSheet}
        onSaved={(patient) => (editing ? undefined : void navigate(`/patients/${patient.id}`))}
      />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Delete ${removing?.name ?? person}?`}
        description={
          clinic
            ? 'The patient is hidden from searches. This is refused while they have appointments or sales.'
            : 'The customer is hidden from searches. This is refused while they have sales.'
        }
        confirmLabel="Delete"
        destructive
        onConfirm={() =>
          removing
            ? remove(removing.id)
                .unwrap()
                .then(() => toast.success(`${Person} deleted`))
                .catch(toastError)
            : undefined
        }
      />
    </>
  );
}

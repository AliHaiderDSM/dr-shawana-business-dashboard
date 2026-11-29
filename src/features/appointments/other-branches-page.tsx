import type { ColumnDef } from '@tanstack/react-table';
import { CalendarPlus, CalendarX, Lock, Pencil, Printer } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { DataTable } from '@/components/shared/data-table';
import { EmptyState } from '@/components/shared/empty-state';
import { DateRangeFilter, enumOptions, FilterSelect } from '@/components/shared/list-filters';
import { PageHeader } from '@/components/shared/page-header';
import { RowActions } from '@/components/shared/row-actions';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useListState } from '@/hooks/use-list-state';
import { useAuth } from '@/lib/auth/auth-context';
import { branchStore } from '@/lib/auth/session';
import {
  appointmentsApi,
  useGetBookedByMeAppointmentsQuery,
  useGetBookingBranchesQuery,
  type AllBranchesAppointment,
} from '@redux/features/appointments';
import { clearApiCacheKeepingMe } from '@redux/features/auth';
import { useAppDispatch } from '@redux/hooks';
import { branchAppointmentColumns } from './all-appointments-page';
import { AppointmentFormSheet } from './appointment-form-sheet';
import { STATUS_LABELS } from './constants';
import { StatusDialog, type StatusChange } from './status-dialog';

export function OtherBranchesPage() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { me, can } = useAuth();
  const allowed = Boolean(me?.profile.canBookAllBranches);
  const list = useListState({ defaultSort: '-date' });
  const query = useGetBookedByMeAppointmentsQuery(list.query, { skip: !allowed });
  const branches = useGetBookingBranchesQuery(undefined, { skip: !allowed });
  const [branchId, setBranchId] = useState(() => branchStore.bookingBranch() ?? '');
  const [formOpen, setFormOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = appointmentsApi.useDetail(editingId ?? undefined);
  const [statusChange, setStatusChange] = useState<StatusChange | null>(null);

  const bookIn = (id: string) => {
    setBranchId(id);
    if (branchStore.setBookingBranch(id)) dispatch(clearApiCacheKeepingMe());
  };

  const branchName = (branches.data ?? []).find((b) => b.id === branchId)?.name;

  const openForm = (appointmentId: string | null) => {
    setEditingId(appointmentId);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  };

  if (!allowed)
    return (
      <EmptyState
        icon={Lock}
        title="Booking for other branches is off"
        description="Ask the Super Admin to turn on “Book appointments for every branch” for your account."
      />
    );

  const columns: ColumnDef<AllBranchesAppointment, unknown>[] = [
    ...branchAppointmentColumns(list, query.data?.meta?.total),
    {
      id: 'actions',
      header: '',
      meta: { align: 'right', hideable: false },
      cell: ({ row }) => {
        const a = row.original;
        const open = a.status === 'booked';
        const inBranch = (run: () => void) => () => {
          if (a.branch) bookIn(a.branch.id);
          run();
        };
        return (
          <RowActions
            actions={[
              {
                label: 'Edit',
                icon: Pencil,
                hidden: !can('appointments.update') || !open,
                onSelect: inBranch(() => openForm(a.id)),
              },
              {
                label: 'Print',
                icon: Printer,
                onSelect: inBranch(() => void navigate(`/print/appointment/${a.id}`)),
              },
              {
                label: 'Cancel',
                icon: CalendarX,
                separatorBefore: true,
                hidden: !can('appointments.update') || !open,
                onSelect: inBranch(() =>
                  setStatusChange({
                    appointment: {
                      id: a.id,
                      appointmentNo: a.appointmentNo,
                      repeatNo: a.repeatNo,
                      remark: null,
                    },
                    status: 'cancelled',
                  }),
                ),
              },
            ]}
          />
        );
      },
    },
  ];

  const editReady = !editingId || Boolean(editing.data);

  return (
    <>
      <PageHeader
        title="Other branches"
        description="Book appointments for any branch. Each booking shows in that branch, with its doctors and account sheets."
        actions={
          <>
            <Select value={branchId} onValueChange={bookIn}>
              <SelectTrigger className="w-52">
                <SelectValue placeholder="Choose branch" />
              </SelectTrigger>
              <SelectContent>
                {(branches.data ?? []).map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.code} · {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {can('appointments.create') ? (
              <Button disabled={!branchId} onClick={() => openForm(null)}>
                <CalendarPlus />
                Book appointment
              </Button>
            ) : null}
          </>
        }
      />
      <DataTable
        columns={columns}
        data={query.data?.data}
        meta={query.data?.meta}
        list={list}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        searchPlaceholder="Patient, phone or number"
        exportFileName="booked-for-other-branches"
        emptyTitle="No bookings for other branches yet"
        toolbar={
          <>
            <FilterSelect
              list={list}
              name="branchId"
              allLabel="All branches"
              className="w-44"
              options={(branches.data ?? []).map((b) => ({ value: b.id, label: `${b.code} · ${b.name}` }))}
            />
            <DateRangeFilter list={list} />
            <FilterSelect
              list={list}
              name="status"
              allLabel="All statuses"
              className="w-36"
              options={enumOptions(['booked', 'completed', 'cancelled'] as const, STATUS_LABELS)}
            />
          </>
        }
      />
      {formOpen && editReady ? (
        <AppointmentFormSheet
          key={formKey}
          open={formOpen}
          onOpenChange={(value) => {
            setFormOpen(value);
            if (!value) setEditingId(null);
          }}
          appointment={editingId ? editing.data : null}
          branchName={branchName}
        />
      ) : null}
      <StatusDialog change={statusChange} onClose={() => setStatusChange(null)} />
    </>
  );
}

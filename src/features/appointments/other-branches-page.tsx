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
import { useListState } from '@/hooks/use-list-state';
import { useAuth } from '@/lib/auth/auth-context';
import { branchStore } from '@/lib/auth/session';
import {
  appointmentsApi,
  useGetOtherBranchesAppointmentsQuery,
  useGetBookingBranchesQuery,
  useGetBookingDoctorsQuery,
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
  const query = useGetOtherBranchesAppointmentsQuery(list.query, { skip: !allowed });
  const branches = useGetBookingBranchesQuery(undefined, { skip: !allowed });
  const doctors = useGetBookingDoctorsQuery(undefined, { skip: !allowed });
  const branchFilter = list.filters.branchId;
  const doctorOptions = (doctors.data ?? [])
    .filter((d) => !branchFilter || d.branchId === branchFilter)
    .map((d) => ({ value: d.id, label: branchFilter ? d.name : `${d.name} · ${d.branchCode}` }));
  const [formOpen, setFormOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = appointmentsApi.useDetail(editingId ?? undefined);
  const [statusChange, setStatusChange] = useState<StatusChange | null>(null);

  const bookIn = (id: string | null) => {
    if (branchStore.setBookingBranch(id)) dispatch(clearApiCacheKeepingMe());
  };

  const editingBranch = (query.data?.data ?? []).find((a) => a.id === editingId)?.branch?.name;

  const openForm = (appointmentId: string | null) => {
    if (!appointmentId) bookIn(null);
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
        const mine = Boolean(a.bookedByMe);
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
                hidden: !mine || !can('appointments.update') || !open,
                onSelect: inBranch(() => openForm(a.id)),
              },
              {
                label: 'Print',
                icon: Printer,
                hidden: !mine,
                onSelect: inBranch(() => void navigate(`/print/appointment/${a.id}`)),
              },
              {
                label: 'Cancel',
                icon: CalendarX,
                separatorBefore: true,
                hidden: !mine || !can('appointments.update') || !open,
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
        description="Appointments of every other branch. You can edit, print and cancel the ones you booked. Choose the branch in the booking form."
        actions={
          <>
            {can('appointments.create') ? (
              <Button onClick={() => openForm(null)}>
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
        exportFileName="other-branches-appointments"
        emptyTitle="No appointments in other branches"
        toolbar={
          <>
            <FilterSelect
              list={list}
              name="branchId"
              allLabel="All branches"
              className="w-44"
              options={(branches.data ?? []).map((b) => ({ value: b.id, label: `${b.code} · ${b.name}` }))}
            />
            <FilterSelect
              list={list}
              name="doctorId"
              allLabel="All doctors"
              className="w-48"
              options={doctorOptions}
            />
            <FilterSelect
              list={list}
              name="mine"
              allLabel="Everyone's bookings"
              className="w-44"
              options={[{ value: 'true', label: 'Booked by me' }]}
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
          branchName={editingId ? editingBranch : undefined}
        />
      ) : null}
      <StatusDialog change={statusChange} onClose={() => setStatusChange(null)} />
    </>
  );
}

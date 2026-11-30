import type { ColumnDef } from '@tanstack/react-table';
import { CalendarPlus, Lock } from 'lucide-react';
import { DataTable } from '@/components/shared/data-table';
import { EmptyState } from '@/components/shared/empty-state';
import { DateRangeFilter, enumOptions, FilterSelect } from '@/components/shared/list-filters';
import { PageHeader } from '@/components/shared/page-header';
import { RowActions } from '@/components/shared/row-actions';
import { Button } from '@/components/ui/button';
import { useListState } from '@/hooks/use-list-state';
import { useAuth } from '@/lib/auth/auth-context';
import { formatMoney } from '@/lib/format';
import { branchStore } from '@/lib/auth/session';
import {
  useGetBookingBranchesQuery,
  useGetBookingDoctorsQuery,
  useGetEntryNamesQuery,
  useGetOtherBranchesAppointmentsQuery,
  type OtherBranchAppointment,
} from '@redux/features/appointments';
import { clearApiCacheKeepingMe } from '@redux/features/auth';
import { useAppDispatch } from '@redux/hooks';
import { branchAppointmentColumns } from './all-appointments-page';
import { STATUS_LABELS } from './constants';
import { useAppointmentActions } from './use-appointment-actions';

const moneyColumns: ColumnDef<OtherBranchAppointment, unknown>[] = [
  {
    id: 'receivedAmount',
    header: 'Received',
    accessorKey: 'receivedAmount',
    meta: { align: 'right' },
    cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.receivedAmount)}</span>,
  },
  {
    id: 'remainingAmount',
    header: 'Remaining',
    accessorKey: 'remainingAmount',
    meta: { align: 'right' },
    cell: ({ row }) =>
      Number(row.original.remainingAmount) > 0 ? (
        <span className="font-medium text-destructive tabular-nums">
          {formatMoney(row.original.remainingAmount)}
        </span>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
];

export function OtherBranchesPage() {
  const dispatch = useAppDispatch();
  const { me, can } = useAuth();
  const allowed = Boolean(me?.profile.canBookAllBranches);
  const list = useListState({ defaultSort: '-date' });
  const query = useGetOtherBranchesAppointmentsQuery(list.query, { skip: !allowed });
  const branches = useGetBookingBranchesQuery(undefined, { skip: !allowed });
  const doctors = useGetBookingDoctorsQuery(undefined, { skip: !allowed });
  const entryNames = useGetEntryNamesQuery({ otherBranches: true }, { skip: !allowed });
  const branchFilter = list.filters.branchId;
  const doctorOptions = (doctors.data ?? [])
    .filter((d) => !branchFilter || d.branchId === branchFilter)
    .map((d) => ({ value: d.id, label: branchFilter ? d.name : `${d.name} · ${d.branchCode}` }));

  const bookIn = (id: string | null) => {
    if (branchStore.setBookingBranch(id)) dispatch(clearApiCacheKeepingMe());
  };

  const actions = useAppointmentActions<OtherBranchAppointment>({
    beforeAction: (a) => bookIn(a.branch?.id ?? null),
    branchName: (a) => a.branch?.name,
  });

  if (!allowed)
    return (
      <EmptyState
        icon={Lock}
        title="Booking for other branches is off"
        description="Ask the Super Admin to turn on “Book appointments for every branch” for your account."
      />
    );

  const columns: ColumnDef<OtherBranchAppointment, unknown>[] = [
    ...branchAppointmentColumns<OtherBranchAppointment>(list, query.data?.meta?.total).flatMap((column) =>
      column.id === 'fee' ? moneyColumns : [column],
    ),
    {
      id: 'actions',
      header: '',
      meta: { align: 'right', hideable: false },
      cell: ({ row }) => <RowActions actions={actions.actionsFor(row.original)} />,
    },
  ];

  return (
    <>
      <PageHeader
        title="Other branches"
        description="Appointments of every other branch. Choose the branch in the booking form."
        actions={
          can('appointments.create') ? (
            <Button
              onClick={() => {
                bookIn(null);
                actions.openNew();
              }}
            >
              <CalendarPlus />
              Book appointment
            </Button>
          ) : null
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
              name="enteredBy"
              allLabel="Any entry by"
              className="w-44"
              options={(entryNames.data ?? []).map((name) => ({ value: name, label: name }))}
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
      {actions.dialogs}
    </>
  );
}

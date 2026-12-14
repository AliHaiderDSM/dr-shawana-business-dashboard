import type { ColumnDef } from '@tanstack/react-table';
import { CalendarPlus, Hash, Lock } from 'lucide-react';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { DataTable } from '@/components/shared/data-table';
import { EmptyState } from '@/components/shared/empty-state';
import { DateRangeFilter, enumOptions, FilterSelect } from '@/components/shared/list-filters';
import { PageHeader } from '@/components/shared/page-header';
import { RowActions } from '@/components/shared/row-actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BHRT_LABELS } from '@/features/patients/constants';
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
import { MODE_LABELS, STATUS_LABELS, VISIT_LABELS } from './constants';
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
  const { me, canBookAppointments } = useAuth();
  const [params] = useSearchParams();
  const allowed = Boolean(me?.profile.canBookAllBranches);
  const list = useListState({ defaultSort: '-appointmentNo' });
  const userSetSort = params.get('sort') != null;
  const timeSequenced = Boolean(list.filters.doctorId) && Boolean(list.filters.from) && !userSetSort;
  const effectiveSort = timeSequenced ? '-date' : list.sort;
  const listQuery = useMemo(() => {
    const base = { ...list.query };
    if (effectiveSort) base.sort = effectiveSort;
    else delete base.sort;
    return base;
  }, [list.query, effectiveSort]);
  const tableList = effectiveSort === list.sort ? list : { ...list, sort: effectiveSort };
  const query = useGetOtherBranchesAppointmentsQuery(listQuery, { skip: !allowed });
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
          canBookAppointments ? (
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
        list={tableList}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        searchPlaceholder="Patient, phone or number"
        exportFileName="other-branches-appointments"
        emptyTitle="No appointments in other branches"
        toolbar={
          <>
            <div className="relative">
              <Hash className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={list.filters.patientNo ?? ''}
                onChange={(e) => list.setFilter('patientNo', e.target.value.replace(/\D/g, '') || undefined)}
                placeholder="Patient ID"
                inputMode="numeric"
                className="h-9 w-32 pl-9 tabular-nums"
                aria-label="Search by patient ID"
              />
            </div>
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
            <DateRangeFilter list={list} placeholder="Appointment date" />
            <div className="relative">
              <CalendarPlus className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="date"
                value={list.filters.createdOn ?? ''}
                onChange={(e) => list.setFilter('createdOn', e.target.value || undefined)}
                className="h-9 w-44 pl-9 tabular-nums"
                aria-label="Booked on (entry date)"
                title="Booked on — the date the appointment was entered"
              />
            </div>
            <FilterSelect
              list={list}
              name="status"
              allLabel="All statuses"
              className="w-36"
              options={enumOptions(['booked', 'completed', 'cancelled'] as const, STATUS_LABELS)}
            />
            <FilterSelect
              list={list}
              name="mode"
              allLabel="Online & physical"
              className="w-44"
              options={enumOptions(['online', 'physical'] as const, MODE_LABELS)}
            />
            <FilterSelect
              list={list}
              name="visitType"
              allLabel="All types"
              className="w-32"
              options={enumOptions(['new', 'followup'] as const, VISIT_LABELS)}
            />
            <FilterSelect
              list={list}
              name="repeat"
              allLabel="All appointments"
              className="w-44"
              options={[
                { value: 'false', label: 'Main appointments' },
                { value: 'true', label: 'Repeat visits' },
              ]}
            />
            <FilterSelect
              list={list}
              name="bhrtStatus"
              allLabel="Any BHRT"
              className="w-36"
              options={enumOptions(['on', 'off', 'recommended', 'none'] as const, BHRT_LABELS)}
            />
          </>
        }
      />
      {actions.dialogs}
    </>
  );
}

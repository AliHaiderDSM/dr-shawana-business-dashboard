import type { ColumnDef } from '@tanstack/react-table';
import {
  CalendarCheck,
  CalendarPlus,
  Hash,
  LayoutList,
  CalendarDays,
  Repeat,
  Trash2,
  UserPlus,
  Users,
  Waypoints,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { DataTable } from '@/components/shared/data-table';
import { DateRangeFilter, enumOptions, FilterSelect } from '@/components/shared/list-filters';
import { PageHeader } from '@/components/shared/page-header';
import { APP_STATUS_LABELS, PatientAppBadge } from '@/components/shared/patient-app-icon';
import { PatientId } from '@/components/shared/patient-id';
import { RowActions } from '@/components/shared/row-actions';
import { serialColumn } from '@/components/shared/serial-column';
import { StatCard } from '@/components/shared/stat-card';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { doctorsApi, useMyDoctorProfile } from '@redux/features/doctors';
import { BHRT_LABELS } from '@/features/patients/constants';
import { patientsApi } from '@redux/features/patients';
import { useListState } from '@/hooks/use-list-state';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDate, formatDateTime, formatMoney } from '@/lib/format';
import {
  useAppointmentList,
  useAppointmentSummary,
  useGetEntryNamesQuery,
  type Appointment,
  type AppointmentSummaryQuery,
} from '@redux/features/appointments';
import {
  appointmentNumber,
  MODE_LABELS,
  STATUS_LABELS,
  timeLabel,
  timeRange,
  VISIT_LABELS,
} from './constants';
import { AppointmentCalendar } from './appointment-calendar';
import { useAppointmentActions } from './use-appointment-actions';
import { VisitCell } from './visit-cell';

const CALENDAR_KEYS = new Set(['view', 'span', 'day']);
const SUMMARY_KEYS = new Set([
  'doctorId',
  'status',
  'mode',
  'visitType',
  'bhrtStatus',
  'repeat',
  'search',
  'enteredBy',
  'patientNo',
  'createdOn',
]);

function PatientName({ name }: { name: string | undefined }) {
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const measure = (el: HTMLElement) => setCut(el.scrollWidth > el.clientWidth);
  return (
    <Tooltip open={open && cut} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <div
          className="max-w-40 truncate font-medium"
          onMouseEnter={(e) => measure(e.currentTarget)}
          onFocus={(e) => measure(e.currentTarget)}
        >
          {name}
        </div>
      </TooltipTrigger>
      <TooltipContent side="top" align="start">
        {name}
      </TooltipContent>
    </Tooltip>
  );
}

export function AppointmentsPage() {
  const navigate = useNavigate();
  const { me, canBookAppointments } = useAuth();
  const isDoctor = me?.role === 'doctor';
  const canSeeDeleted = me?.role === 'branch_admin' || me?.role === 'super_admin';
  const [params, setParams] = useSearchParams();
  const list = useListState({ defaultSort: '-appointmentNo' });
  const defaultView = isDoctor ? 'calendar' : 'list';
  const view =
    list.filters.view === 'calendar' || list.filters.view === 'list' ? list.filters.view : defaultView;
  const userSetSort = params.get('sort') != null;
  const timeSequenced = Boolean(list.filters.doctorId) && Boolean(list.filters.from) && !userSetSort;
  const effectiveSort = timeSequenced ? '-date' : list.sort;
  const listQuery = useMemo(() => {
    const base = Object.fromEntries(Object.entries(list.query).filter(([key]) => !CALENDAR_KEYS.has(key)));
    if (!canSeeDeleted) delete base.deleted;
    if (effectiveSort) base.sort = effectiveSort;
    else delete base.sort;
    return base;
  }, [list.query, effectiveSort, canSeeDeleted]);
  const tableList = effectiveSort === list.sort ? list : { ...list, sort: effectiveSort };
  const showRepeats = list.filters.repeat === 'true';
  const deletedView = canSeeDeleted && list.filters.deleted === 'true';
  const query = useAppointmentList(listQuery);
  const summaryFrom = list.filters.from;
  const summaryTo = list.filters.to ?? list.filters.from;
  const summary = useAppointmentSummary({
    ...(summaryFrom ? { from: summaryFrom } : {}),
    ...(summaryTo ? { to: summaryTo } : {}),
    ...(Object.fromEntries(
      Object.entries(listQuery).filter(([key, value]) => SUMMARY_KEYS.has(key) && value),
    ) as AppointmentSummaryQuery),
  });
  const summaryPeriod =
    summaryFrom && summaryTo
      ? summaryFrom === summaryTo
        ? formatDate(summaryFrom)
        : `${formatDate(summaryFrom)} – ${formatDate(summaryTo)}`
      : 'All dates';
  const doctors = doctorsApi.useOptions();
  const entryNames = useGetEntryNamesQuery({});
  const myDoctor = useMyDoctorProfile(isDoctor);
  const prefillPatientId = params.get('patientId') ?? undefined;
  const prefillPatient = patientsApi.useDetail(params.get('new') === '1' ? prefillPatientId : undefined);
  const actions = useAppointmentActions<Appointment>({
    initiallyBooking: params.get('new') === '1',
    formKey: prefillPatient.data?.id ?? '',
    newDefaults: {
      patientId: prefillPatientId,
      patientName: prefillPatient.data
        ? `${prefillPatient.data.name} · ${prefillPatient.data.phone}`
        : undefined,
      doctorId: list.filters.doctorId,
    },
    onFormClose: () => {
      if (!params.has('new')) return;
      params.delete('new');
      params.delete('patientId');
      setParams(params, { replace: true });
    },
  });

  const columns: ColumnDef<Appointment, unknown>[] = [
    serialColumn<Appointment>({
      page: list.page,
      pageSize: list.pageSize,
      total: query.data?.meta?.total,
      newestFirst: true,
    }),
    {
      id: 'appointmentNo',
      header: 'Appointment #',
      accessorFn: (a) => `APP#${appointmentNumber(a)}`,
      meta: { sortKey: 'appointmentNo' },
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <div className="font-medium">APP#{appointmentNumber(row.original)}</div>
          {row.original.repeatNo ? (
            <div className="text-xs text-muted-foreground">Repeat of APP#{row.original.appointmentNo}</div>
          ) : null}
        </div>
      ),
    },
    {
      id: 'date',
      header: 'Date',
      accessorKey: 'date',
      meta: { sortKey: 'date', hideable: false },
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <div className="font-medium">{formatDate(row.original.date)}</div>
          <div className="text-xs text-muted-foreground">{formatDate(row.original.date, 'EEEE')}</div>
        </div>
      ),
    },
    {
      id: 'time',
      header: 'Time',
      accessorFn: (a) => timeRange(a.timeFrom, a.timeTo),
      cell: ({ row }) => (
        <div className="leading-tight whitespace-nowrap tabular-nums">
          <div className="font-medium">{timeLabel(row.original.timeFrom)}</div>
          <div className="text-xs text-muted-foreground">to {timeLabel(row.original.timeTo)}</div>
        </div>
      ),
    },
    {
      id: 'patient',
      header: 'Patient',
      accessorFn: (a) => `${a.patient?.name ?? ''} ${a.patient?.phone ?? ''}`,
      meta: { hideable: false },
      cell: ({ row }) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <PatientName name={row.original.patient?.name} />
            <PatientId no={row.original.patient?.patientNo} className="text-xs" />
          </div>
          <div className="text-xs text-muted-foreground">{row.original.patient?.phone ?? ''}</div>
        </div>
      ),
    },
    {
      id: 'app',
      header: 'App',
      accessorFn: (a) => APP_STATUS_LABELS[a.patient?.app.status ?? 'not_invited'],
      cell: ({ row }) => <PatientAppBadge app={row.original.patient?.app} />,
    },
    {
      id: 'doctor',
      header: 'Doctor',
      accessorFn: (a) => a.doctor?.name ?? '',
      cell: ({ row }) => row.original.doctor?.name ?? '—',
    },
    {
      id: 'visit',
      header: 'Visit',
      accessorFn: (a) => `${MODE_LABELS[a.mode]} / ${VISIT_LABELS[a.visitType]}`,
      cell: ({ row }) => <VisitCell mode={row.original.mode} visitType={row.original.visitType} />,
    },
    {
      id: 'receivedAmount',
      header: 'Received',
      accessorKey: 'receivedAmount',
      meta: { align: 'right' },
      cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original.receivedAmount)}</span>,
    },
    {
      id: 'discountAmount',
      header: 'Discount',
      accessorKey: 'discountAmount',
      meta: { align: 'right' },
      cell: ({ row }) =>
        Number(row.original.discountAmount) > 0 ? (
          <span className="tabular-nums">
            {formatMoney(row.original.discountAmount)}
            <span className="block text-xs text-muted-foreground">
              {Number(row.original.discountPercent)}%
            </span>
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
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
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: 'createdBy',
      header: 'Entered by',
      accessorFn: (a) => a.createdByName ?? '',
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <div>{row.original.createdByName ?? '—'}</div>
          <div className="text-xs text-muted-foreground">{formatDateTime(row.original.createdAt)}</div>
        </div>
      ),
    },
    deletedView
      ? {
          id: 'deletedAction',
          header: 'Action',
          meta: { align: 'right', hideable: false },
          cell: ({ row }) => (
            <div className="text-right leading-tight whitespace-nowrap">
              <div className="text-xs font-medium text-destructive">Deleted</div>
              <div className="text-xs">{row.original.deletedByName ?? '—'}</div>
              <div className="text-xs text-muted-foreground">
                {row.original.deletedAt ? formatDateTime(row.original.deletedAt) : '—'}
              </div>
            </div>
          ),
        }
      : {
          id: 'actions',
          header: '',
          meta: { align: 'right', hideable: false },
          cell: ({ row }) => <RowActions actions={actions.actionsFor(row.original)} />,
        },
  ];

  const doctorOptions = (doctors.data ?? []).map((d) => ({ value: d.id, label: d.name }));

  return (
    <>
      <PageHeader
        title={isDoctor ? 'My appointments' : 'Appointments'}
        description={
          isDoctor
            ? 'Your bookings. Start a consultation from any appointment.'
            : 'Bookings for every doctor in this branch.'
        }
        actions={
          <>
            <ToggleGroup
              type="single"
              variant="outline"
              value={view}
              onValueChange={(value) =>
                value && list.setFilter('view', value === defaultView ? undefined : value)
              }
            >
              <ToggleGroupItem value="list" className="h-9 px-3" aria-label="List view">
                <LayoutList />
                List
              </ToggleGroupItem>
              <ToggleGroupItem value="calendar" className="h-9 px-3" aria-label="Calendar view">
                <CalendarDays />
                Calendar
              </ToggleGroupItem>
            </ToggleGroup>
            {canSeeDeleted && view === 'list' ? (
              <ToggleGroup
                type="single"
                variant="outline"
                value={deletedView ? 'deleted' : 'entries'}
                onValueChange={(value) =>
                  value && list.setFilter('deleted', value === 'deleted' ? 'true' : undefined)
                }
              >
                <ToggleGroupItem value="entries" className="h-9 px-3" aria-label="Entries">
                  <LayoutList />
                  Entries
                </ToggleGroupItem>
                <ToggleGroupItem value="deleted" className="h-9 px-3" aria-label="Deleted">
                  <Trash2 />
                  Deleted
                </ToggleGroupItem>
              </ToggleGroup>
            ) : null}
            {canBookAppointments && me?.profile.canBookAllBranches ? (
              <Button variant="outline" onClick={() => void navigate('/appointments/other-branches')}>
                <Waypoints />
                Other branches
              </Button>
            ) : null}
            {canBookAppointments ? (
              <Button onClick={actions.openNew}>
                <CalendarPlus />
                Book appointment
              </Button>
            ) : null}
          </>
        }
      />
      {view === 'calendar' || deletedView ? null : (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Appointments"
            icon={CalendarCheck}
            value={summary.data?.appointments ?? '—'}
            hint={`${summaryPeriod} · repeats not counted`}
          />
          <StatCard
            label="Repeat visits"
            icon={Repeat}
            value={summary.data?.repeats ?? '—'}
            hint="Like APP#4.1, no fee"
          />
          <StatCard
            label="New patients"
            icon={UserPlus}
            value={summary.data?.newPatients ?? '—'}
            hint="First visit in this period"
          />
          <StatCard
            label="Patients seen"
            icon={Users}
            value={summary.data?.patientsSeen ?? '—'}
            hint="Different patients, each counted once"
          />
        </div>
      )}
      {view === 'calendar' ? (
        <AppointmentCalendar
          list={list}
          doctors={(doctors.data ?? [])
            .filter((d) => !isDoctor || d.id === myDoctor.data?.id)
            .map((d) => ({ id: d.id, name: d.name }))}
          lockDoctor={isDoctor}
          defaultSpan={isDoctor ? 'week' : 'day'}
        />
      ) : (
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
          inlineToolbar
          exportFileName="appointments"
          emptyTitle={
            deletedView ? 'No deleted appointments' : showRepeats ? 'No repeat visits' : 'No appointments'
          }
          emptyDescription={
            deletedView
              ? 'Deleted appointments will appear here with who removed them and when.'
              : showRepeats
                ? 'Repeat visits like APP#4.1 are booked from a completed appointment.'
                : 'Book the first appointment for this branch.'
          }
          toolbar={
            <>
              <div className="relative">
                <Hash className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={list.filters.patientNo ?? ''}
                  onChange={(e) =>
                    list.setFilter('patientNo', e.target.value.replace(/\D/g, '') || undefined)
                  }
                  placeholder="Patient ID"
                  inputMode="numeric"
                  className="h-9 w-32 pl-9 tabular-nums"
                  aria-label="Search by patient ID"
                />
              </div>
              <DateRangeFilter list={list} placeholder="Appointment date" />
              <label
                className="flex h-9 items-center gap-2 rounded-md border bg-background pl-3 text-sm text-muted-foreground"
                title="The date the appointment was entered"
              >
                <CalendarPlus className="size-4 shrink-0" />
                Booked on
                <Input
                  type="date"
                  value={list.filters.createdOn ?? ''}
                  onChange={(e) => list.setFilter('createdOn', e.target.value || undefined)}
                  className="h-8 w-36 border-0 tabular-nums shadow-none focus-visible:ring-0"
                  aria-label="Booked on"
                />
              </label>
              {isDoctor ? null : (
                <FilterSelect
                  list={list}
                  name="doctorId"
                  allLabel="All doctors"
                  className="w-44"
                  options={doctorOptions}
                />
              )}
              <FilterSelect
                list={list}
                name="enteredBy"
                allLabel="Any entry by"
                className="w-44"
                options={(entryNames.data ?? []).map((name) => ({ value: name, label: name }))}
              />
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
      )}
      {actions.dialogs}
    </>
  );
}

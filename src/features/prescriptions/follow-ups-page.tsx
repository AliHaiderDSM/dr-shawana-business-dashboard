import type { ColumnDef } from '@tanstack/react-table';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { CalendarPlus, Eye, Printer, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { DataTable } from '@/components/shared/data-table';
import { DateRangeFilter, FilterCombobox, FilterSelect } from '@/components/shared/list-filters';
import { PageHeader } from '@/components/shared/page-header';
import { APP_STATUS_LABELS, PatientAppBadge } from '@/components/shared/patient-app-icon';
import { PatientId } from '@/components/shared/patient-id';
import { RowActions } from '@/components/shared/row-actions';
import { StatusBadge, type Tone } from '@/components/shared/status-badge';
import { TruncatedText } from '@/components/shared/truncated-text';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useListState, type ListState } from '@/hooks/use-list-state';
import { useAuth } from '@/lib/auth/auth-context';
import { selectableBranchOptions, useBranchOptions } from '@/lib/auth/branches';
import { formatDate, formatDateTime, formatRelative, isoDate } from '@/lib/format';
import { doctorsApi, useAllBranchesDoctorOptions } from '@redux/features/doctors';
import { useListOccupationsQuery } from '@redux/features/occupations';
import { useGetFollowUpsQuery, type FollowUpPatient } from '@redux/features/prescriptions';
import { PatientActivityDetails, type ActivityCategory } from '../patient-activity/patient-activity-details';
import { FollowupChangeNote } from './followup-change-note';
import {
  PATIENT_FLAG_DETAILS,
  PATIENT_FLAG_FILTERS,
  flagBadges,
  patientFlagQuery,
} from '../consultations/patient-flag-options';

function dueLabel(followupDate: string): { text: string; tone: Tone } {
  const days = differenceInCalendarDays(parseISO(followupDate), parseISO(isoDate()));
  if (days === 0) return { text: 'Today', tone: 'warning' };
  if (days === 1) return { text: 'Tomorrow', tone: 'info' };
  if (days > 1) return { text: `In ${days} days`, tone: 'neutral' };
  if (days === -1) return { text: '1 day overdue', tone: 'danger' };
  return { text: `${-days} days overdue`, tone: 'danger' };
}

const ANY = '__any__';

function FlagFilter({ list }: { list: ListState }) {
  const flag = list.filters.flag;
  const detail = flag ? PATIENT_FLAG_DETAILS[flag] : undefined;
  return (
    <>
      <Select
        value={flag ?? ANY}
        onValueChange={(value) =>
          list.setFilters({ flag: value === ANY ? undefined : value, flagDetail: undefined })
        }
      >
        <SelectTrigger size="sm" className="h-9 w-44" aria-label="Patient flag">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>Any patient flag</SelectItem>
          {PATIENT_FLAG_FILTERS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {detail ? (
        <Select
          value={list.filters.flagDetail ?? ANY}
          onValueChange={(value) => list.setFilter('flagDetail', value === ANY ? undefined : value)}
        >
          <SelectTrigger size="sm" className="h-9 w-48" aria-label="Flag detail">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>{detail.allLabel}</SelectItem>
            {detail.options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
    </>
  );
}

function CityFilter({ list }: { list: ListState }) {
  const [value, setValue] = useState(list.filters.city ?? '');
  const apply = () => list.setFilter('city', value.trim() || undefined);
  return (
    <Input
      value={value}
      placeholder="City"
      aria-label="City"
      className="h-9 w-32"
      onChange={(e) => setValue(e.target.value)}
      onBlur={apply}
      onKeyDown={(e) => e.key === 'Enter' && apply()}
    />
  );
}

export function FollowUpsPage() {
  const navigate = useNavigate();
  const { me, can, isSuperAdmin, setBranchId } = useAuth();
  const [activityPatient, setActivityPatient] = useState<string | null>(null);
  const [activityCategory, setActivityCategory] = useState<ActivityCategory | null>(null);
  const list = useListState({ defaultSort: 'followupDate' });
  const chosenBranch = list.filters.branch;
  const allBranches = isSuperAdmin && !chosenBranch;
  const openInBranch = (row: FollowUpPatient, path: string) => {
    if (isSuperAdmin) setBranchId(row.branch.id);
    void navigate(path);
  };
  const chosenState = list.filters.state;
  const query = useGetFollowUpsQuery({
    ...list.query,
    branch: undefined,
    branchId: isSuperAdmin ? (chosenBranch ?? '') : undefined,
    state: chosenState === 'all' ? undefined : (chosenState ?? 'upcoming'),
    flag: patientFlagQuery(list.filters.flag, list.filters.flagDetail),
    flagDetail: undefined,
  });
  const branches = useBranchOptions(isSuperAdmin);
  const branchOptions = selectableBranchOptions(branches.data).map((b) => ({ value: b.id, label: b.name }));
  const doctors = doctorsApi.useOptions(
    isSuperAdmin ? { branchId: chosenBranch } : {},
    me?.role !== 'doctor' && (!isSuperAdmin || Boolean(chosenBranch)),
  );
  const allDoctors = useAllBranchesDoctorOptions(allBranches);
  const doctorOptions = allBranches
    ? (allDoctors.data ?? []).map((d) => ({
        value: d.id,
        label: d.branchCode ? `${d.name} (${d.branchCode})` : d.name,
      }))
    : (doctors.data ?? []).map((d) => ({ value: d.id, label: d.name }));
  const occupations = useListOccupationsQuery(undefined, { skip: !can('consultations.view') });
  const occupationOptions = (occupations.data ?? []).map((o) => ({ value: o.name, label: o.name }));

  const columns: ColumnDef<FollowUpPatient, unknown>[] = [
    {
      id: 'followupDate',
      header: 'Follow up',
      accessorKey: 'followupDate',
      meta: { sortKey: 'followupDate', hideable: false },
      cell: ({ row }) => {
        const due = dueLabel(row.original.followupDate);
        return (
          <div className="whitespace-nowrap">
            <div className="font-medium">{formatDate(row.original.followupDate)}</div>
            <FollowupChangeNote change={row.original.followupChange} compact className="mt-0.5" />
            {row.original.followUpDone ? (
              <StatusBadge tone="success" className="mt-1">
                Follow up done
              </StatusBadge>
            ) : row.original.nextAppointment ? null : (
              <StatusBadge tone={due.tone} className="mt-1">
                {due.text}
              </StatusBadge>
            )}
          </div>
        );
      },
    },
    {
      id: 'patient',
      header: 'Patient',
      accessorFn: (r) => r.patient.name,
      meta: { hideable: false },
      cell: ({ row }) => (
        <div>
          <div className="flex items-center gap-1.5">
            <TruncatedText text={row.original.patient.name} className="font-medium" />
            <PatientId no={row.original.patient.patientNo} className="text-xs" />
          </div>
          <div className="text-xs text-muted-foreground tabular-nums">{row.original.patient.phone}</div>
        </div>
      ),
    },
    {
      id: 'app',
      header: 'App',
      accessorFn: (r) => APP_STATUS_LABELS[r.patient.app.status],
      cell: ({ row }) => <PatientAppBadge app={row.original.patient.app} />,
    },
    {
      id: 'flags',
      header: 'Patient flags',
      accessorFn: (r) => flagBadges(r.patient.flags).join(', '),
      cell: ({ row }) => {
        const badges = flagBadges(row.original.patient.flags);
        return badges.length ? (
          <div className="flex max-w-52 flex-wrap gap-1">
            {badges.map((badge) => (
              <StatusBadge key={badge} tone="info">
                {badge}
              </StatusBadge>
            ))}
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        );
      },
    },
    {
      id: 'lastMessage',
      header: 'Last message',
      accessorFn: (r) => (r.patient.lastMessageAt ? formatDateTime(r.patient.lastMessageAt) : 'Never'),
      meta: { sortKey: 'lastMessageAt' },
      cell: ({ row }) =>
        row.original.patient.lastMessageAt ? (
          <div className="whitespace-nowrap" title={formatDateTime(row.original.patient.lastMessageAt)}>
            <div>{formatRelative(row.original.patient.lastMessageAt)}</div>
            <div className="text-xs text-muted-foreground">
              {formatDate(row.original.patient.lastMessageAt)}
            </div>
          </div>
        ) : (
          <span className="text-muted-foreground">Never</span>
        ),
    },
    {
      id: 'city',
      header: 'City',
      accessorFn: (r) => r.patient.city ?? '',
      cell: ({ row }) => row.original.patient.city ?? '—',
    },
    {
      id: 'occupation',
      header: 'Occupation',
      accessorFn: (r) => r.patient.occupation ?? '',
      cell: ({ row }) => (
        <div className="max-w-44">
          <div className="truncate">{row.original.patient.occupation ?? '—'}</div>
          {row.original.patient.husbandOccupation ? (
            <div className="truncate text-xs text-muted-foreground">
              Husband: {row.original.patient.husbandOccupation}
            </div>
          ) : null}
        </div>
      ),
    },
    ...(allBranches
      ? [
          {
            id: 'branch',
            header: 'Branch',
            accessorFn: (r: FollowUpPatient) => r.branch.name,
            cell: ({ row }: { row: { original: FollowUpPatient } }) => (
              <StatusBadge tone="neutral">{row.original.branch.code}</StatusBadge>
            ),
          } satisfies ColumnDef<FollowUpPatient, unknown>,
        ]
      : []),
    {
      id: 'doctor',
      header: 'Doctor',
      accessorFn: (r) => r.doctor.name,
    },
    {
      id: 'date',
      header: 'Last visit',
      accessorKey: 'date',
      meta: { sortKey: 'date' },
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <div>{formatDate(row.original.date)}</div>
          <div className="text-xs text-muted-foreground">Prescription #{row.original.prescriptionNo}</div>
        </div>
      ),
    },
    {
      id: 'next',
      header: 'Next appointment',
      accessorFn: (r) => r.nextAppointment?.date ?? '',
      cell: ({ row }) =>
        row.original.nextAppointment ? (
          <div className="whitespace-nowrap">
            {row.original.followUpDone ? (
              <StatusBadge tone="success">Visited</StatusBadge>
            ) : (
              <StatusBadge tone="info">Booked</StatusBadge>
            )}
            <div className="mt-1 text-xs text-muted-foreground">
              {formatDate(row.original.nextAppointment.date)} · {row.original.nextAppointment.timeFrom}
            </div>
          </div>
        ) : (
          <StatusBadge tone="neutral">Not booked</StatusBadge>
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
              label: 'Book appointment',
              icon: CalendarPlus,
              hidden: !can('appointments.create') || Boolean(row.original.nextAppointment),
              onSelect: () =>
                openInBranch(row.original, `/appointments?new=1&patientId=${row.original.patient.id}`),
            },
            {
              label: 'Open appointment',
              icon: Eye,
              hidden: !row.original.nextAppointment,
              onSelect: () =>
                openInBranch(row.original, `/appointments/${row.original.nextAppointment?.id ?? ''}`),
            },
            {
              label: 'Patient profile',
              icon: UserRound,
              onSelect: () => void navigate(`/patients/${row.original.patient.id}`),
            },
            {
              label: 'Print prescription',
              icon: Printer,
              hidden: !can('prescriptions.view'),
              onSelect: () => void navigate(`/print/prescription/${row.original.prescriptionId}`),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Follow-up Patients"
        description="Each patient's follow up date from their latest prescription. Upcoming ones show first; choose Overdue or All follow ups in the status filter, and filter by last visit or next appointment date (this week, this month…), appointment, app use or when the patient last messaged."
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
        searchPlaceholder="Patient name, phone or ID"
        inlineToolbar
        exportFileName="follow-up-patients"
        onRowClick={(r) => {
          if (!isSuperAdmin) return void navigate(`/patients/${r.patient.id}`);
          setActivityCategory(null);
          setActivityPatient(r.patient.id);
        }}
        rowClassName={(r) => (r.followUpDone ? 'bg-success-soft hover:bg-success-soft' : undefined)}
        emptyTitle="No follow-ups"
        emptyDescription="Follow up dates come from prescriptions. Change the dates or filters."
        toolbar={
          <>
            {isSuperAdmin ? (
              <FilterSelect
                list={list}
                name="branch"
                allLabel="All branches"
                className="w-44"
                options={branchOptions}
              />
            ) : null}
            <DateRangeFilter list={list} placeholder="Any follow up date" presets />
            <DateRangeFilter
              list={list}
              placeholder="Any last visit date"
              fromKey="visitFrom"
              toKey="visitTo"
              presets
            />
            <DateRangeFilter
              list={list}
              placeholder="Any next appointment date"
              fromKey="appointmentFrom"
              toKey="appointmentTo"
              presets
            />
            <FilterSelect
              list={list}
              name="state"
              allLabel="Upcoming"
              className="w-44"
              options={[
                { value: 'overdue', label: 'Overdue' },
                { value: 'all', label: 'All follow ups' },
              ]}
            />
            <FilterSelect
              list={list}
              name="appointment"
              allLabel="Any appointment"
              className="w-44"
              options={[
                { value: 'booked', label: 'Booked' },
                { value: 'not_booked', label: 'Not booked' },
                { value: 'visited', label: 'Visited (follow up done)' },
              ]}
            />
            <FilterSelect
              list={list}
              name="app"
              allLabel="App: everyone"
              className="w-44"
              options={[
                { value: 'active', label: 'Using app' },
                { value: 'invited', label: 'Code given, not used' },
                { value: 'not_invited', label: 'No app' },
                { value: 'disabled', label: 'App turned off' },
              ]}
            />
            <FlagFilter list={list} />
            <FilterSelect
              list={list}
              name="lastMessage"
              allLabel="Any last message"
              className="w-44"
              options={[
                { value: 'today', label: 'Messaged today' },
                { value: 'week', label: 'In the last 7 days' },
                { value: 'month', label: 'In the last 30 days' },
                { value: 'older', label: 'Over 30 days ago' },
                { value: 'never', label: 'Never messaged' },
              ]}
            />
            <CityFilter list={list} />
            {can('consultations.view') ? (
              <>
                <FilterCombobox
                  list={list}
                  name="occupation"
                  allLabel="Occupation"
                  className="w-40"
                  contentClassName="w-64"
                  options={occupationOptions}
                />
                <FilterCombobox
                  list={list}
                  name="husbandOccupation"
                  allLabel="Husband occupation"
                  className="w-44"
                  contentClassName="w-64"
                  options={occupationOptions}
                />
              </>
            ) : null}
            {me?.role === 'doctor' ? null : (
              <FilterSelect
                list={list}
                name="doctorId"
                allLabel="All doctors"
                className="w-44"
                options={doctorOptions}
              />
            )}
          </>
        }
      />
      <Sheet open={Boolean(activityPatient)} onOpenChange={(open) => !open && setActivityPatient(null)}>
        <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-4xl">
          <SheetHeader>
            <SheetTitle>Patient activity</SheetTitle>
            <SheetDescription>Appointments and sales of this patient across every branch.</SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-6">
            {activityPatient ? (
              <PatientActivityDetails
                patientId={activityPatient}
                category={activityCategory}
                onCategoryChange={setActivityCategory}
              />
            ) : null}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

import type { ColumnDef } from '@tanstack/react-table';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { CalendarPlus, Eye, Printer, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router';
import { DataTable } from '@/components/shared/data-table';
import { DateRangeFilter, FilterSelect } from '@/components/shared/list-filters';
import { PageHeader } from '@/components/shared/page-header';
import { PatientId } from '@/components/shared/patient-id';
import { RowActions } from '@/components/shared/row-actions';
import { StatusBadge, type Tone } from '@/components/shared/status-badge';
import { TruncatedText } from '@/components/shared/truncated-text';
import { useListState } from '@/hooks/use-list-state';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDate, isoDate } from '@/lib/format';
import { doctorsApi } from '@redux/features/doctors';
import { useGetFollowUpsQuery, type FollowUpPatient } from '@redux/features/prescriptions';

function dueLabel(followupDate: string): { text: string; tone: Tone } {
  const days = differenceInCalendarDays(parseISO(followupDate), parseISO(isoDate()));
  if (days === 0) return { text: 'Today', tone: 'warning' };
  if (days === 1) return { text: 'Tomorrow', tone: 'info' };
  if (days > 1) return { text: `In ${days} days`, tone: 'neutral' };
  if (days === -1) return { text: '1 day overdue', tone: 'danger' };
  return { text: `${-days} days overdue`, tone: 'danger' };
}

export function FollowUpsPage() {
  const navigate = useNavigate();
  const { me, can } = useAuth();
  const list = useListState({ defaultSort: 'followupDate' });
  const query = useGetFollowUpsQuery(list.query);
  const doctors = doctorsApi.useOptions({}, me?.role !== 'doctor');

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
            {row.original.nextAppointment ? null : (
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
      id: 'city',
      header: 'City',
      accessorFn: (r) => r.patient.city ?? '',
      cell: ({ row }) => row.original.patient.city ?? '—',
    },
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
            <StatusBadge tone="success">Booked</StatusBadge>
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
              onSelect: () => void navigate(`/appointments?new=1&patientId=${row.original.patient.id}`),
            },
            {
              label: 'Open appointment',
              icon: Eye,
              hidden: !row.original.nextAppointment,
              onSelect: () => void navigate(`/appointments/${row.original.nextAppointment?.id ?? ''}`),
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
        description="Each patient's follow up date from their latest prescription. Call the ones not booked yet and book their next appointment."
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
        onRowClick={(r) => void navigate(`/patients/${r.patient.id}`)}
        emptyTitle="No follow-ups"
        emptyDescription="Follow up dates come from prescriptions. Change the dates or filters."
        toolbar={
          <>
            <DateRangeFilter list={list} placeholder="Any follow up date" />
            <FilterSelect
              list={list}
              name="state"
              allLabel="Booked or not"
              className="w-40"
              options={[
                { value: 'not_booked', label: 'Not booked' },
                { value: 'booked', label: 'Booked' },
              ]}
            />
            {me?.role === 'doctor' ? null : (
              <FilterSelect
                list={list}
                name="doctorId"
                allLabel="All doctors"
                className="w-44"
                options={(doctors.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
              />
            )}
          </>
        }
      />
    </>
  );
}

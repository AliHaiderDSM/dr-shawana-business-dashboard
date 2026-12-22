import type { ColumnDef } from '@tanstack/react-table';
import { CalendarPlus, FilePlus2, Pencil, Receipt } from 'lucide-react';
import { AppAccessPanel } from '@/features/patient-requests/app-access-panel';
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { DataTable } from '@/components/shared/data-table';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { PageHeader } from '@/components/shared/page-header';
import { PatientId } from '@/components/shared/patient-id';
import { DetailList, Panel } from '@/components/shared/panel';
import { DetailSkeleton } from '@/components/shared/skeletons';
import { StatCard } from '@/components/shared/stat-card';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { appointmentNumber, timeRange } from '@/features/appointments/constants';
import { useAppointmentList, type Appointment } from '@redux/features/appointments';
import { BhrtPanel } from '@/features/clinical/bhrt-panel';
import { BloodWorkPanel } from '@/features/clinical/blood-work-panel';
import { ReportSelectionProvider } from '@/features/clinical/report-selection';
import { MedicalRecordsPanel } from '@/features/clinical/medical-records-panel';
import { MrsChart } from '@/features/clinical/mrs-chart';
import { TreatmentPlansPanel } from '@/features/clinical/treatment-plans-panel';
import { prescriptionsApi, type Prescription } from '@redux/features/prescriptions';
import { SALE_TYPE_LABELS } from '@/features/sales/constants';
import { useSales, type SaleListItem } from '@redux/features/sales';
import { useListState } from '@/hooks/use-list-state';
import { getRegion } from '@/lib/region';
import { useAuth } from '@/lib/auth/auth-context';
import { formatCount, formatDate, formatMoney } from '@/lib/format';
import { patientsApi, usePatientSummary } from '@redux/features/patients';
import { BhrtBadge } from './bhrt-badge';
import { PatientFormSheet } from './patient-form-sheet';
import { PatientTimelineView } from './patient-timeline';

const appointmentColumns: ColumnDef<Appointment, unknown>[] = [
  {
    id: 'appointmentNo',
    header: 'No',
    accessorKey: 'appointmentNo',
    cell: ({ row }) => <span className="text-muted-foreground">#{appointmentNumber(row.original)}</span>,
  },
  {
    id: 'date',
    header: 'Date',
    accessorKey: 'date',
    meta: { sortKey: 'date' },
    cell: ({ row }) => (
      <div>
        <div className="font-medium">{formatDate(row.original.date)}</div>
        <div className="text-xs text-muted-foreground">
          {timeRange(row.original.timeFrom, row.original.timeTo)}
        </div>
      </div>
    ),
  },
  { id: 'doctor', header: 'Doctor', accessorFn: (a) => a.doctor?.name ?? '' },
  {
    id: 'receivedAmount',
    header: 'Received',
    accessorKey: 'receivedAmount',
    meta: { align: 'right' },
    cell: ({ row }) => formatMoney(row.original.receivedAmount),
  },
  {
    id: 'status',
    header: 'Status',
    accessorKey: 'status',
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
];

const prescriptionColumns: ColumnDef<Prescription, unknown>[] = [
  {
    id: 'prescriptionNo',
    header: 'No',
    accessorKey: 'prescriptionNo',
    cell: ({ row }) => <span className="text-muted-foreground">#{row.original.prescriptionNo}</span>,
  },
  { id: 'date', header: 'Date', accessorKey: 'date', cell: ({ row }) => formatDate(row.original.date) },
  { id: 'doctor', header: 'Doctor', accessorFn: (p) => p.doctor?.name ?? '' },
  {
    id: 'diagnosis',
    header: 'Diagnosis',
    accessorKey: 'diagnosis',
    cell: ({ row }) => <span className="line-clamp-1 max-w-80">{row.original.diagnosis}</span>,
  },
  { id: 'items', header: 'Items', accessorFn: (p) => p.items.length, meta: { align: 'right' } },
];

function AppointmentsTab({ patientId }: { patientId: string }) {
  const navigate = useNavigate();
  const list = useListState({ prefix: 'a_', defaultSort: '-date', pageSize: 10 });
  const query = useAppointmentList({ ...list.query, patientId });
  return (
    <DataTable
      columns={appointmentColumns}
      data={query.data?.data}
      meta={query.data?.meta}
      list={list}
      isLoading={query.isLoading}
      isFetching={query.isFetching}
      error={query.error}
      onRetry={() => void query.refetch()}
      searchPlaceholder="Search appointments"
      onRowClick={(a) => void navigate(`/appointments/${a.id}`)}
      emptyTitle="No appointments yet"
    />
  );
}

const saleColumns: ColumnDef<SaleListItem, unknown>[] = [
  {
    id: 'invoiceNo',
    header: 'Invoice',
    accessorKey: 'invoiceNo',
    cell: ({ row }) => <span className="font-medium">{row.original.invoiceNo}</span>,
  },
  { id: 'date', header: 'Date', accessorKey: 'date', cell: ({ row }) => formatDate(row.original.date) },
  { id: 'type', header: 'Type', accessorFn: (s) => SALE_TYPE_LABELS[s.saleType] },
  {
    id: 'total',
    header: 'Total',
    accessorKey: 'total',
    meta: { align: 'right' },
    cell: ({ row }) => formatMoney(row.original.total),
  },
  {
    id: 'status',
    header: 'Payment',
    accessorKey: 'paymentStatus',
    cell: ({ row }) => <StatusBadge status={row.original.paymentStatus} />,
  },
];

function SalesTab({ patientId, canOpen }: { patientId: string; canOpen: boolean }) {
  const navigate = useNavigate();
  const list = useListState({ prefix: 's_', defaultSort: '-invoiceSeq', pageSize: 10 });
  const query = useSales({ ...list.query, patientId });
  return (
    <DataTable
      columns={saleColumns}
      data={query.data?.data}
      meta={query.data?.meta}
      list={list}
      isLoading={query.isLoading}
      isFetching={query.isFetching}
      error={query.error}
      onRetry={() => void query.refetch()}
      searchPlaceholder="Search invoice"
      onRowClick={canOpen ? (s) => void navigate(`/sales/${s.id}`) : undefined}
      emptyTitle="No sales yet"
    />
  );
}

function PrescriptionsTab({ patientId }: { patientId: string }) {
  const navigate = useNavigate();
  const list = useListState({ prefix: 'p_', defaultSort: '-date', pageSize: 10 });
  const query = prescriptionsApi.useList({ ...list.query, patientId });
  return (
    <DataTable
      columns={prescriptionColumns}
      data={query.data?.data}
      meta={query.data?.meta}
      list={list}
      isLoading={query.isLoading}
      isFetching={query.isFetching}
      error={query.error}
      onRetry={() => void query.refetch()}
      searchPlaceholder="Search prescriptions"
      onRowClick={(p) => void navigate(`/print/prescription/${p.id}`)}
      emptyTitle="No prescriptions yet"
    />
  );
}

export function PatientProfilePage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { me, can, canBookAppointments } = useAuth();
  const [params, setParams] = useSearchParams();
  const patient = patientsApi.useDetail(id);
  const summary = usePatientSummary(id);
  const [editOpen, setEditOpen] = useState(false);
  const clinic = getRegion().clinic;
  const clinical = can('consultations.view');
  const canEditClinical = can('consultations.create') || can('consultations.update');

  if (patient.isLoading) return <DetailSkeleton />;
  if (patient.error || !patient.data)
    return <ErrorState error={patient.error} onRetry={() => void patient.refetch()} />;
  const p = patient.data;
  const s = summary.data;
  const tab = clinic ? (params.get('tab') ?? 'appointments') : 'sales';

  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            {p.name}
            <PatientId no={p.patientNo} className="text-base" />
            {clinic ? <BhrtBadge status={p.bhrtStatus} /> : null}
          </span>
        }
        description={[p.phone, p.city, p.age ? `${p.age} years` : null].filter(Boolean).join(' · ')}
        actions={
          <>
            {can('patients.update') ? (
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil />
                Edit
              </Button>
            ) : null}
            {can('prescriptions.create') ? (
              <Button variant="outline" onClick={() => void navigate('/prescriptions/new')}>
                <FilePlus2 />
                Prescription
              </Button>
            ) : null}
            {!clinic && can('sales.create') ? (
              <Button onClick={() => void navigate('/sales/new')}>
                <Receipt />
                Add sale
              </Button>
            ) : null}
            {canBookAppointments && clinic ? (
              <Button onClick={() => void navigate(`/appointments?new=1&patientId=${p.id}`)}>
                <CalendarPlus />
                Book appointment
              </Button>
            ) : null}
          </>
        }
      />

      {clinic ? (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Appointments"
            value={s ? formatCount(s.appointments.total) : '…'}
            hint={
              s ? `${s.appointments.completed} completed · ${s.appointments.cancelled} cancelled` : undefined
            }
          />
          <StatCard
            label="Last visit"
            value={s?.appointments.lastVisit ? formatDate(s.appointments.lastVisit) : '—'}
          />
          <StatCard
            label="Next appointment"
            value={s?.appointments.nextAppointment ? formatDate(s.appointments.nextAppointment.date) : '—'}
            hint={s?.appointments.nextAppointment?.doctor?.name}
          />
          <StatCard label="Paid for appointments" value={s ? formatMoney(s.payments.totalReceived) : '…'} />
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="space-y-6 self-start">
          <Panel title="Details">
            <DetailList
              items={[
                { label: 'Phone', value: p.phone },
                { label: 'City', value: p.city },
                { label: 'Country', value: p.country },
                { label: 'Age', value: p.age },
                { label: 'Date of birth', value: p.dateOfBirth ? formatDate(p.dateOfBirth) : null },
                ...(clinic
                  ? [
                      { label: 'Weight', value: p.weightKg ? `${Number(p.weightKg)} kg` : null },
                      { label: 'Height', value: p.heightCm ? `${Number(p.heightCm)} cm` : null },
                    ]
                  : []),
                { label: clinic ? 'Patient since' : 'Customer since', value: formatDate(p.createdAt) },
              ]}
            />
            {p.address ? (
              <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">{p.address}</p>
            ) : null}
          </Panel>
          {clinic ? (
            <AppAccessPanel patientId={p.id} phone={p.phone} canManage={can('patients.update')} />
          ) : null}
        </div>

        <Tabs
          value={tab}
          onValueChange={(value) =>
            setParams(
              (current) => {
                const next = new URLSearchParams(current);
                next.set('tab', value);
                return next;
              },
              { replace: true },
            )
          }
          className="min-w-0"
        >
          <TabsList className="flex h-auto w-full flex-wrap justify-start">
            {clinic ? <TabsTrigger value="appointments">Appointments</TabsTrigger> : null}
            <TabsTrigger value="sales">Sales</TabsTrigger>
            {clinical ? <TabsTrigger value="history">History</TabsTrigger> : null}
            {can('prescriptions.view') ? (
              <TabsTrigger value="prescriptions">Prescriptions</TabsTrigger>
            ) : null}
            {clinical ? <TabsTrigger value="plans">Plans</TabsTrigger> : null}
            {clinical ? <TabsTrigger value="records">Medical records</TabsTrigger> : null}
            {clinical ? <TabsTrigger value="bhrt">BHRT</TabsTrigger> : null}
          </TabsList>
          <TabsContent value="appointments" className="mt-4">
            <AppointmentsTab patientId={p.id} />
          </TabsContent>
          <TabsContent value="sales" className="mt-4">
            {can('sales.view') || me?.role === 'doctor' ? (
              <SalesTab patientId={p.id} canOpen={can('sales.view')} />
            ) : (
              <div className="rounded-xl border bg-card">
                <EmptyState icon={Receipt} title="Sales" description="Your role cannot see sales." />
              </div>
            )}
          </TabsContent>
          {clinical ? (
            <TabsContent value="history" className="mt-4">
              <PatientTimelineView patientId={p.id} />
            </TabsContent>
          ) : null}
          {can('prescriptions.view') ? (
            <TabsContent value="prescriptions" className="mt-4">
              <PrescriptionsTab patientId={p.id} />
            </TabsContent>
          ) : null}
          {clinical ? (
            <TabsContent value="plans" className="mt-4">
              <TreatmentPlansPanel patientId={p.id} />
            </TabsContent>
          ) : null}
          {clinical ? (
            <TabsContent value="records" className="mt-4 space-y-6">
              <ReportSelectionProvider>
                <MedicalRecordsPanel patientId={p.id} canEdit={canEditClinical} />
                <BloodWorkPanel patientId={p.id} canEdit={canEditClinical} />
              </ReportSelectionProvider>
            </TabsContent>
          ) : null}
          {clinical ? (
            <TabsContent value="bhrt" className="mt-4 space-y-6">
              <BhrtPanel patientId={p.id} canEdit={canEditClinical} />
              <Panel title="MRS history">
                <MrsChart patientId={p.id} />
              </Panel>
            </TabsContent>
          ) : null}
        </Tabs>
      </div>

      <PatientFormSheet patient={p} open={editOpen} onOpenChange={setEditOpen} />
    </>
  );
}

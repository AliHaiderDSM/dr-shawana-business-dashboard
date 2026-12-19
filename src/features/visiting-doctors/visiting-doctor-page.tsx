import type { ColumnDef } from '@tanstack/react-table';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { DataTable } from '@/components/shared/data-table';
import { DateRangePicker } from '@/components/shared/date-range-picker';
import { ErrorState } from '@/components/shared/error-state';
import { PageHeader } from '@/components/shared/page-header';
import { Panel } from '@/components/shared/panel';
import { PatientId } from '@/components/shared/patient-id';
import { serialColumn } from '@/components/shared/serial-column';
import { DetailSkeleton } from '@/components/shared/skeletons';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { branchAppointmentColumns } from '@/features/appointments/all-appointments-page';
import { useListState, useResetPageOn, type ListState } from '@/hooks/use-list-state';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDate, formatMoney, isoDate } from '@/lib/format';
import { useAllBranchesAppointments, type AllBranchesAppointment } from '@redux/features/appointments';
import { useBranchOptions } from '@redux/features/branches';
import {
  useGetVisitingDoctorSalesQuery,
  useGetVisitingDoctorSummaryQuery,
  type VisitingDoctorSale,
} from '@redux/features/visiting-doctors';
import { CurrentStay, VisitingDoctorChart, VisitingDoctorTotals } from './visiting-doctor-chart';

const ALL = 'all';

interface RecordsFilter {
  from: string;
  to: string;
  branchId?: string;
}

interface RecordsProps {
  doctorId: string;
  filter: RecordsFilter;
}

const useRecordList = (prefix: string, filter: RecordsFilter) => {
  const list = useListState({ defaultSort: '-date', prefix });
  useResetPageOn(list.setPage, JSON.stringify(filter));
  return list;
};

function AppointmentRecords({ doctorId, filter }: RecordsProps) {
  const navigate = useNavigate();
  const { setBranchId } = useAuth();
  const list = useRecordList('appointments.', filter);
  const query = useAllBranchesAppointments({ ...list.query, ...filter, doctorId });
  return (
    <DataTable
      columns={branchAppointmentColumns<AllBranchesAppointment>(list, query.data?.meta?.total).filter(
        (column) => column.id !== 'doctor',
      )}
      data={query.data?.data}
      meta={query.data?.meta}
      list={list}
      isLoading={query.isLoading}
      isFetching={query.isFetching}
      error={query.error}
      onRetry={() => void query.refetch()}
      onRowClick={(a) => {
        if (a.branch) setBranchId(a.branch.id);
        void navigate(`/appointments/${a.id}`);
      }}
      searchPlaceholder="Patient, phone or number"
      exportFileName="visiting-doctor-appointments"
      emptyTitle="No appointments in this period"
    />
  );
}

const saleColumns = (
  list: ListState,
  total: number | undefined,
): ColumnDef<VisitingDoctorSale, unknown>[] => [
  serialColumn<VisitingDoctorSale>({ page: list.page, pageSize: list.pageSize, total, newestFirst: true }),
  {
    id: 'invoiceNo',
    header: 'Invoice',
    accessorKey: 'invoiceNo',
    meta: { hideable: false },
    cell: ({ row }) => (
      <div className="whitespace-nowrap">
        <div className="font-medium">{row.original.invoiceNo}</div>
        {row.original.estimated ? (
          <span
            className="rounded-full bg-warning-soft px-2 py-0.5 text-xs text-warning-soft-foreground"
            title="No doctor was saved on this sale. It is counted because the patient had an appointment with this doctor."
          >
            Estimated
          </span>
        ) : null}
      </div>
    ),
  },
  {
    id: 'date',
    header: 'Date',
    accessorKey: 'date',
    meta: { sortKey: 'date' },
    cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.date)}</span>,
  },
  {
    id: 'patient',
    header: 'Customer',
    accessorKey: 'patient',
    cell: ({ row }) => (
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="truncate font-medium">{row.original.patient}</span>
          <PatientId no={row.original.patientNo} className="text-xs" />
        </div>
        <div className="text-xs text-muted-foreground">{row.original.phone ?? ''}</div>
      </div>
    ),
  },
  { id: 'branch', header: 'Branch', accessorKey: 'branchName' },
  {
    id: 'saleType',
    header: 'Type',
    accessorFn: (s) => (s.saleType === 'online' ? 'Online' : 'Office'),
  },
  ...(
    [
      ['total', 'Total'],
      ['received', 'Received'],
      ['remaining', 'Remaining'],
    ] as const
  ).map(([key, header]): ColumnDef<VisitingDoctorSale, unknown> => ({
    id: key,
    header,
    accessorKey: key,
    meta: { align: 'right' },
    cell: ({ row }) => <span className="tabular-nums">{formatMoney(row.original[key])}</span>,
  })),
  {
    id: 'paymentStatus',
    header: 'Payment',
    accessorKey: 'paymentStatus',
    cell: ({ row }) => <StatusBadge status={row.original.paymentStatus} />,
  },
];

function SaleRecords({ doctorId, filter }: RecordsProps) {
  const navigate = useNavigate();
  const { setBranchId } = useAuth();
  const list = useRecordList('sales.', filter);
  const query = useGetVisitingDoctorSalesQuery({ doctorId, query: { ...list.query, ...filter } });
  return (
    <DataTable
      columns={saleColumns(list, query.data?.meta.total)}
      data={query.data?.data}
      meta={query.data?.meta}
      list={list}
      isLoading={query.isLoading}
      isFetching={query.isFetching}
      error={query.error}
      onRetry={() => void query.refetch()}
      onRowClick={(s) => {
        setBranchId(s.branchId);
        void navigate(`/sales/${s.id}`);
      }}
      searchPlaceholder="Invoice, customer or phone"
      exportFileName="visiting-doctor-sales"
      emptyTitle="No sales in this period"
    />
  );
}

export function VisitingDoctorPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const branches = useBranchOptions(true);
  const today = isoDate();
  const chosen = { from: params.get('from') ?? undefined, to: params.get('to') ?? undefined };
  const from = chosen.from ?? `${today.slice(0, 7)}-01`;
  const branchId = params.get('branchId') ?? undefined;
  const filter: RecordsFilter = {
    from,
    to: chosen.to ?? (from > today ? from : today),
    ...(branchId ? { branchId } : {}),
  };
  const tab = params.get('tab') === 'sales' ? 'sales' : 'appointments';
  const summary = useGetVisitingDoctorSummaryQuery({ doctorId: id, ...filter });

  const change = (changes: Record<string, string | undefined>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );

  if (summary.isLoading) return <DetailSkeleton />;
  if (summary.error || !summary.data)
    return <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />;

  const data = summary.data;
  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2 text-muted-foreground">
        <Link to="/visiting-doctors">
          <ArrowLeft />
          Visiting doctors
        </Link>
      </Button>
      <PageHeader
        title={data.doctor}
        description={`${formatDate(data.period.from)} – ${formatDate(data.period.to)}, across every branch`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DateRangePicker
              from={chosen.from}
              to={chosen.to}
              placeholder="This month"
              onChange={(range) => change({ from: range.from, to: range.to ?? range.from })}
            />
            <Select
              value={branchId ?? ALL}
              onValueChange={(value) => change({ branchId: value === ALL ? undefined : value })}
            >
              <SelectTrigger size="sm" className="h-9 w-44" aria-label="Branch">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All branches</SelectItem>
                {(branches.data ?? [])
                  .filter((b) => b.kind === 'branch')
                  .map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        }
      />
      <div className="space-y-6">
        <Panel title="Totals" actions={<CurrentStay visit={data.currentVisit} />}>
          <VisitingDoctorTotals totals={data.totals} />
        </Panel>
        <Panel title="By branch" description="Sales and appointment payments received in each branch">
          <VisitingDoctorChart branches={data.branches} />
        </Panel>
        <div className="space-y-4">
          <ToggleGroup
            type="single"
            variant="outline"
            value={tab}
            onValueChange={(value) => value && change({ tab: value === 'sales' ? 'sales' : undefined })}
          >
            <ToggleGroupItem value="appointments" className="h-9 px-4">
              Appointments
            </ToggleGroupItem>
            <ToggleGroupItem value="sales" className="h-9 px-4">
              Sales
            </ToggleGroupItem>
          </ToggleGroup>
          {tab === 'sales' ? (
            <SaleRecords doctorId={id} filter={filter} />
          ) : (
            <AppointmentRecords doctorId={id} filter={filter} />
          )}
        </div>
      </div>
    </>
  );
}

import { CalendarDays, Receipt, Stethoscope } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Combobox } from '@/components/shared/combobox';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { PageHeader } from '@/components/shared/page-header';
import { PatientId } from '@/components/shared/patient-id';
import { Panel } from '@/components/shared/panel';
import { DetailSkeleton } from '@/components/shared/skeletons';
import {
  appointmentNumber,
  MODE_LABELS,
  STATUS_LABELS,
  VISIT_LABELS,
} from '@/features/appointments/constants';
import {
  usePatientActivity,
  usePatientActivitySearch,
  type PatientActivityCategory,
} from '@redux/features/patient-activity';
import { formatDate, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

const CATEGORIES: { value: NonNullable<PatientActivityCategory>; label: string; tone: string }[] = [
  { value: 'serious', label: 'Serious', tone: 'border-destructive bg-destructive-soft text-destructive' },
  { value: 'moderate', label: 'Moderate', tone: 'border-warning bg-warning-soft text-warning' },
  { value: 'mild', label: 'Mild', tone: 'border-info bg-info-soft text-info' },
  { value: 'follow_up', label: 'Follow up', tone: 'border-primary bg-primary-soft text-primary' },
];

function CategoryBadge({ category }: { category: PatientActivityCategory }) {
  if (!category) return <span className="text-muted-foreground">—</span>;
  const option = CATEGORIES.find((c) => c.value === category);
  if (!option) return <span className="text-muted-foreground">—</span>;
  return (
    <span className={cn('rounded-full border px-2 py-0.5 text-xs font-medium', option.tone)}>
      {option.label}
    </span>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof CalendarDays;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card p-4 shadow-xs">
      <div className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-lg font-semibold tabular-nums">{value}</div>
      </div>
    </div>
  );
}

export function PatientActivityPage() {
  const [params, setParams] = useSearchParams();
  const patientId = params.get('patientId') ?? '';
  const category = (params.get('category') as NonNullable<PatientActivityCategory> | null) ?? null;
  const [search, setSearch] = useState('');
  const results = usePatientActivitySearch(search);
  const activity = usePatientActivity(patientId || null, category ?? undefined);
  const patient = activity.data?.patient;

  const setParam = (key: string, value: string | null) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  const choose = (value: string | null) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set('patientId', value);
        else next.delete('patientId');
        next.delete('category');
        return next;
      },
      { replace: true },
    );
  };

  return (
    <>
      <PageHeader
        title="Patient activity"
        description="Look up any patient by ID, phone or name to see their appointments and sales across every branch, and filter visits by the category the doctor set at the start of the consultation."
        actions={
          <Combobox
            className="w-full sm:w-96"
            value={patientId || null}
            onChange={(value) => choose(value)}
            selectedLabel={patient ? `${patient.name} · ${patient.phone}` : null}
            onSearchChange={setSearch}
            loading={results.isFetching && !results.data}
            clearable
            placeholder="Find a patient by ID, phone or name"
            searchPlaceholder="Patient ID, phone or name"
            options={(results.data ?? []).map((p) => ({
              value: p.id,
              label: `${p.name} · #${p.patientNo}`,
              hint: p.phone,
            }))}
          />
        }
      />

      {!patientId ? (
        <Panel>
          <EmptyState
            title="Pick a patient"
            description="Search by name or phone above to see every appointment and sale recorded for that patient, in any branch."
          />
        </Panel>
      ) : activity.isLoading ? (
        <DetailSkeleton />
      ) : activity.error ? (
        <ErrorState error={activity.error} onRetry={() => void activity.refetch()} />
      ) : activity.data ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">{patient?.name}</h2>
            <PatientId no={patient?.patientNo} className="text-sm" />
            <span className="text-sm text-muted-foreground tabular-nums">{patient?.phone}</span>
            {patient?.city ? <span className="text-sm text-muted-foreground">{patient.city}</span> : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <SummaryCard
              icon={CalendarDays}
              label="Appointments"
              value={String(activity.data.summary.appointments)}
            />
            <SummaryCard icon={Receipt} label="Sales" value={String(activity.data.summary.sales)} />
            <SummaryCard
              icon={Stethoscope}
              label="Sales total"
              value={formatMoney(activity.data.summary.salesTotal)}
            />
          </div>

          <Panel
            title="Appointments"
            description="Visits across all branches. Filter by the category set at the start of each consultation."
            bodyClassName="p-0"
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setParam('category', null)}
                  className={cn(
                    'rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
                    !category
                      ? 'border-foreground bg-foreground text-background'
                      : 'border-border bg-background text-muted-foreground hover:bg-accent',
                  )}
                >
                  All
                </button>
                {CATEGORIES.map((option) => {
                  const active = category === option.value;
                  const count = activity.data?.summary.categoryCounts[option.value] ?? 0;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setParam('category', active ? null : option.value)}
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
                        active
                          ? option.tone
                          : 'border-border bg-background text-muted-foreground hover:bg-accent',
                      )}
                    >
                      {option.label}
                      <span className="ml-1 tabular-nums opacity-70">{count}</span>
                    </button>
                  );
                })}
              </div>
            }
          >
            {activity.data.appointments.length === 0 ? (
              <EmptyState
                title="No appointments"
                description={category ? 'No visits match this category.' : 'This patient has no appointments yet.'}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-5 py-2.5 font-medium">#</th>
                      <th className="px-5 py-2.5 font-medium">Date</th>
                      <th className="px-5 py-2.5 font-medium">Branch</th>
                      <th className="px-5 py-2.5 font-medium">Doctor</th>
                      <th className="px-5 py-2.5 font-medium">Type</th>
                      <th className="px-5 py-2.5 font-medium">Status</th>
                      <th className="px-5 py-2.5 font-medium">Category</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activity.data.appointments.map((a) => (
                      <tr key={a.id} className="border-b last:border-0">
                        <td className="px-5 py-2.5 tabular-nums">{appointmentNumber(a)}</td>
                        <td className="px-5 py-2.5 whitespace-nowrap">{formatDate(a.date)}</td>
                        <td className="px-5 py-2.5">{a.branchName}</td>
                        <td className="px-5 py-2.5">{a.doctor ?? '—'}</td>
                        <td className="px-5 py-2.5 whitespace-nowrap text-muted-foreground">
                          {VISIT_LABELS[a.visitType as 'new' | 'followup']} ·{' '}
                          {MODE_LABELS[a.mode as 'online' | 'physical']}
                        </td>
                        <td className="px-5 py-2.5">{STATUS_LABELS[a.status as 'booked'] ?? a.status}</td>
                        <td className="px-5 py-2.5">
                          <CategoryBadge category={a.category} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel title="Sales" description="Every sale billed to this patient, in any branch." bodyClassName="p-0">
            {activity.data.sales.length === 0 ? (
              <EmptyState title="No sales" description="This patient has no sales yet." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-5 py-2.5 font-medium">Invoice</th>
                      <th className="px-5 py-2.5 font-medium">Date</th>
                      <th className="px-5 py-2.5 font-medium">Branch</th>
                      <th className="px-5 py-2.5 font-medium">Type</th>
                      <th className="px-5 py-2.5 text-right font-medium">Total</th>
                      <th className="px-5 py-2.5 text-right font-medium">Received</th>
                      <th className="px-5 py-2.5 text-right font-medium">Remaining</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activity.data.sales.map((s) => (
                      <tr key={s.id} className="border-b last:border-0">
                        <td className="px-5 py-2.5 font-medium">{s.invoiceNo}</td>
                        <td className="px-5 py-2.5 whitespace-nowrap">{formatDate(s.date)}</td>
                        <td className="px-5 py-2.5">{s.branchName}</td>
                        <td className="px-5 py-2.5 text-muted-foreground capitalize">{s.saleType}</td>
                        <td className="px-5 py-2.5 text-right tabular-nums">{formatMoney(s.total)}</td>
                        <td className="px-5 py-2.5 text-right tabular-nums">{formatMoney(s.received)}</td>
                        <td className="px-5 py-2.5 text-right tabular-nums">{formatMoney(s.remaining)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      ) : null}
    </>
  );
}

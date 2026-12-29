import { CalendarDays, Eye, Receipt, Stethoscope } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { PatientId } from '@/components/shared/patient-id';
import { Panel } from '@/components/shared/panel';
import { DetailSkeleton } from '@/components/shared/skeletons';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { appointmentNumber } from '@/features/appointments/constants';
import { VisitCell } from '@/features/appointments/visit-cell';
import {
  OLD_VISIT_CATEGORIES,
  VISIT_CATEGORIES,
  visitCategoryOf,
} from '@/features/consultations/visit-categories';
import { branchStore } from '@/lib/auth/session';
import { formatDate, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import { usePatientActivity, type PatientActivityCategory } from '@redux/features/patient-activity';

export type ActivityCategory = NonNullable<PatientActivityCategory>;

function CategoryBadge({ category }: { category: PatientActivityCategory }) {
  if (!category) return <span className="text-muted-foreground">—</span>;
  const option = visitCategoryOf(category);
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

export function PatientActivityDetails({
  patientId,
  category,
  onCategoryChange,
  branch = false,
  showCategories = true,
}: {
  patientId: string;
  category: ActivityCategory | null;
  onCategoryChange: (category: ActivityCategory | null) => void;
  branch?: boolean;
  showCategories?: boolean;
}) {
  const activity = usePatientActivity(patientId, category ?? undefined, branch);
  const patient = activity.data?.patient;
  const navigate = useNavigate();
  const location = useLocation();
  const openAppointment = (id: string, branchId: string) => {
    branchStore.setViewBranch(branchId);
    void navigate(`/appointments/${id}`, { state: { from: `${location.pathname}${location.search}` } });
  };

  if (activity.isLoading) return <DetailSkeleton />;
  if (activity.error) return <ErrorState error={activity.error} onRetry={() => void activity.refetch()} />;
  if (!activity.data) return null;

  return (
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
        description={
          showCategories
            ? 'Visits across all branches. Filter by the category set at the start of each consultation.'
            : branch
              ? 'Visits in this branch.'
              : 'Visits across all branches.'
        }
        bodyClassName="p-0"
        actions={
          showCategories ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onCategoryChange(null)}
                className={cn(
                  'rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
                  !category
                    ? 'border-foreground bg-foreground text-background'
                    : 'border-border bg-background text-muted-foreground hover:bg-accent',
                )}
              >
                All
              </button>
              {[
                ...VISIT_CATEGORIES,
                ...OLD_VISIT_CATEGORIES.filter(
                  (c) => (activity.data?.summary.categoryCounts[c.value] ?? 0) > 0 || category === c.value,
                ),
              ].map((option) => {
                const active = category === option.value;
                const count = activity.data?.summary.categoryCounts[option.value] ?? 0;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onCategoryChange(active ? null : option.value)}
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
          ) : undefined
        }
      >
        {activity.data.appointments.length === 0 ? (
          <EmptyState
            title="No appointments"
            description={
              category ? 'No visits match this category.' : 'This patient has no appointments yet.'
            }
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
                  <th className="px-5 py-2.5 text-right font-medium">Payment</th>
                  {showCategories ? <th className="px-5 py-2.5 font-medium">Category</th> : null}
                  <th className="w-0 px-3 py-2.5">
                    <span className="sr-only">View</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {activity.data.appointments.map((a) => (
                  <tr
                    key={a.id}
                    className="cursor-pointer border-b transition-colors last:border-0 hover:bg-muted/50"
                    onClick={() => openAppointment(a.id, a.branchId)}
                  >
                    <td className="px-5 py-2.5 tabular-nums">{appointmentNumber(a)}</td>
                    <td className="px-5 py-2.5 whitespace-nowrap">{formatDate(a.date)}</td>
                    <td className="px-5 py-2.5">{a.branchName}</td>
                    <td className="px-5 py-2.5">{a.doctor ?? '—'}</td>
                    <td className="px-5 py-2.5">
                      <VisitCell
                        mode={a.mode as 'online' | 'physical'}
                        visitType={a.visitType as 'new' | 'followup'}
                      />
                    </td>
                    <td className="px-5 py-2.5">
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="px-5 py-2.5 text-right tabular-nums">{formatMoney(a.received)}</td>
                    {showCategories ? (
                      <td className="px-5 py-2.5">
                        <CategoryBadge category={a.category} />
                      </td>
                    ) : null}
                    <td className="px-3 py-1.5 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label={`View appointment ${appointmentNumber(a)}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          openAppointment(a.id, a.branchId);
                        }}
                      >
                        <Eye />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel
        title="Sales"
        description={
          branch
            ? 'Every sale billed to this patient in this branch.'
            : 'Every sale billed to this patient, in any branch.'
        }
        bodyClassName="p-0"
      >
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
  );
}

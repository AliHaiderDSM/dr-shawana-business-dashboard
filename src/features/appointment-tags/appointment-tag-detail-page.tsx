import { ArrowLeft, Tags, X } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { PageHeader } from '@/components/shared/page-header';
import { PatientId } from '@/components/shared/patient-id';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import {
  useGetAppointmentTagQuery,
  useRemoveAppointmentFromTagMutation,
  type TaggedAppointment,
} from '@redux/features/appointment-tags';
import { appointmentNumber, MODE_LABELS, VISIT_LABELS } from '@/features/appointments/constants';
import { toastError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDate } from '@/lib/format';

export function AppointmentTagDetailPage() {
  const { id = '' } = useParams();
  const { can } = useAuth();
  const tag = useGetAppointmentTagQuery(id);
  const [unlink] = useRemoveAppointmentFromTagMutation();
  const [toRemove, setToRemove] = useState<TaggedAppointment | null>(null);
  const canRemove = can('appointmentTags.update');

  const appointments = tag.data?.appointments ?? [];

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2 text-muted-foreground">
        <Link to="/appointment-tags">
          <ArrowLeft />
          All tags
        </Link>
      </Button>

      <PageHeader
        title={
          <span className="inline-flex items-center gap-2">
            {tag.data ? (
              <span
                aria-hidden
                className="inline-block size-3.5 shrink-0 rounded-full"
                style={{ backgroundColor: tag.data.color }}
              />
            ) : null}
            {tag.data?.name ?? 'Tag'}
          </span>
        }
        eyebrow="Appointment tag"
        description={
          tag.data
            ? `${tag.data.appointmentCount} appointment${tag.data.appointmentCount === 1 ? '' : 's'}`
            : undefined
        }
      />

      {tag.isError ? (
        <ErrorState error={tag.error} onRetry={() => void tag.refetch()} />
      ) : tag.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : appointments.length === 0 ? (
        <div className="rounded-xl border bg-card shadow-xs">
          <EmptyState
            icon={Tags}
            title="No appointments in this tag"
            description="Add appointments to this tag from the consultation page."
          />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Appointment</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Patient</th>
                <th className="px-4 py-3 font-medium">Doctor</th>
                <th className="px-4 py-3 font-medium">Visit</th>
                <th className="px-4 py-3 font-medium">Status</th>
                {canRemove ? <th className="px-4 py-3" /> : null}
              </tr>
            </thead>
            <tbody>
              {appointments.map((a) => (
                <tr key={a.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-3 tabular-nums">
                    <Link
                      to={`/appointments/${a.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      #{appointmentNumber(a)}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{formatDate(a.date)}</td>
                  <td className="px-4 py-3">
                    <Link to={`/patients/${a.patientId}`} className="hover:underline">
                      {a.patientName}
                    </Link>
                    <PatientId no={a.patientNo} className="ml-2 text-xs" />
                  </td>
                  <td className="px-4 py-3">{a.doctorName ?? '—'}</td>
                  <td className="px-4 py-3">
                    {VISIT_LABELS[a.visitType as 'new' | 'followup']} ·{' '}
                    {MODE_LABELS[a.mode as 'online' | 'physical']}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={a.status} />
                  </td>
                  {canRemove ? (
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Remove from tag"
                        onClick={() => setToRemove(a)}
                      >
                        <X />
                      </Button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={toRemove !== null}
        onOpenChange={(open) => !open && setToRemove(null)}
        title="Remove from tag?"
        description="This only removes the appointment from this tag. The appointment itself is not affected."
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          if (!toRemove) return;
          unlink({ id, appointmentId: toRemove.id })
            .unwrap()
            .then(() => toast.success('Removed from tag'))
            .catch(toastError);
          setToRemove(null);
        }}
      />
    </>
  );
}

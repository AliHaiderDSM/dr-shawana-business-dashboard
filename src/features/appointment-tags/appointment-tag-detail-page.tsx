import { ArrowLeft, Tags, X } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { PageHeader } from '@/components/shared/page-header';
import { PatientId } from '@/components/shared/patient-id';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import {
  useGetAppointmentTagQuery,
  useRemovePatientFromTagMutation,
  type TaggedPatient,
} from '@redux/features/appointment-tags';
import { toastError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDate } from '@/lib/format';

export function AppointmentTagDetailPage() {
  const { id = '' } = useParams();
  const { can } = useAuth();
  const tag = useGetAppointmentTagQuery(id);
  const [unlink] = useRemovePatientFromTagMutation();
  const [toRemove, setToRemove] = useState<TaggedPatient | null>(null);
  const canRemove = can('appointmentTags.update');

  const patients = tag.data?.patients ?? [];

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
            ? `${tag.data.patientCount} patient${tag.data.patientCount === 1 ? '' : 's'}`
            : undefined
        }
      />

      {tag.isError ? (
        <ErrorState error={tag.error} onRetry={() => void tag.refetch()} />
      ) : tag.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : patients.length === 0 ? (
        <div className="rounded-xl border bg-card shadow-xs">
          <EmptyState
            icon={Tags}
            title="No patients in this tag"
            description="Add patients to this tag from the consultation page."
          />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Patient</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">City</th>
                <th className="px-4 py-3 font-medium text-right">Visits</th>
                <th className="px-4 py-3 font-medium">Last visit</th>
                {canRemove ? <th className="px-4 py-3" /> : null}
              </tr>
            </thead>
            <tbody>
              {patients.map((p) => (
                <tr key={p.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <Link to={`/patients/${p.id}`} className="font-medium text-primary hover:underline">
                      {p.name}
                    </Link>
                    <PatientId no={p.patientNo} className="ml-2 text-xs" />
                  </td>
                  <td className="px-4 py-3">{p.phone}</td>
                  <td className="px-4 py-3">{p.city}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{p.visits}</td>
                  <td className="px-4 py-3">{p.lastVisit ? formatDate(p.lastVisit) : '—'}</td>
                  {canRemove ? (
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Remove from tag"
                        onClick={() => setToRemove(p)}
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
        description="This only removes the patient from this tag. The patient is not affected."
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          if (!toRemove) return;
          unlink({ id, patientId: toRemove.id })
            .unwrap()
            .then(() => toast.success('Removed from tag'))
            .catch(toastError);
          setToRemove(null);
        }}
      />
    </>
  );
}

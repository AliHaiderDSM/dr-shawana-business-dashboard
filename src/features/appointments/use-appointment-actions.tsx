import {
  CalendarCheck,
  CalendarX,
  Eye,
  FilePlus2,
  FileText,
  HeartPulse,
  Link2,
  MessageSquareText,
  Pencil,
  Printer,
  Repeat,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import type { RowAction } from '@/components/shared/row-actions';
import { toastError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDate } from '@/lib/format';
import { appointmentsApi, patientLink, type Appointment } from '@redux/features/appointments';
import { AppointmentFormSheet, type BookingDefaults } from './appointment-form-sheet';
import { ClinicalSheet, type ClinicalTarget } from './clinical-sheet';
import { appointmentNumber } from './constants';
import { StatusDialog, type StatusChange } from './status-dialog';

interface AppointmentActionsOptions<T extends Appointment> {
  newDefaults?: BookingDefaults;
  formKey?: string;
  initiallyBooking?: boolean;
  onFormClose?: () => void;
  beforeAction?: (appointment: T) => void;
  branchName?: (appointment: T) => string | undefined;
}

export function useAppointmentActions<T extends Appointment>(options: AppointmentActionsOptions<T> = {}) {
  const navigate = useNavigate();
  const { can, isSuperAdmin } = useAuth();
  const [remove] = appointmentsApi.useRemove();
  const [booking, setBooking] = useState(options.initiallyBooking ?? false);
  const [formKey, setFormKey] = useState(0);
  const [editing, setEditing] = useState<T | null>(null);
  const [repeatOf, setRepeatOf] = useState<T | null>(null);
  const [statusChange, setStatusChange] = useState<StatusChange | null>(null);
  const [removing, setRemoving] = useState<T | null>(null);
  const [clinical, setClinical] = useState<ClinicalTarget | null>(null);
  const canConsult = can('consultations.view');

  const openForm = (edit: T | null, repeat: T | null) => {
    setEditing(edit);
    setRepeatOf(repeat);
    setFormKey((k) => k + 1);
    setBooking(true);
  };

  const closeForm = (open: boolean) => {
    setBooking(open);
    if (!open) options.onFormClose?.();
  };

  const copyLink = (a: T) => {
    patientLink(a.id)
      .then((link) => navigator.clipboard.writeText(link))
      .then(
        () => toast.success('Patient link copied. It works without login for 30 days.'),
        (error: unknown) => toastError(error),
      );
  };

  const actionsFor = (a: T): RowAction[] => {
    const open = a.status === 'booked';
    const run = (action: () => void) => () => {
      options.beforeAction?.(a);
      action();
    };
    return [
      {
        label: 'Add prescription',
        icon: FilePlus2,
        hidden: !can('prescriptions.create'),
        onSelect: run(
          () =>
            void navigate(
              `/prescriptions/new?patientId=${a.patientId}&doctorId=${a.doctorId}&date=${a.date}`,
            ),
        ),
      },
      { label: 'View', icon: Eye, onSelect: run(() => void navigate(`/appointments/${a.id}`)) },
      {
        label: 'Copy link',
        icon: Link2,
        hidden: !canConsult || isSuperAdmin,
        onSelect: run(() => copyLink(a)),
      },
      {
        label: 'Remarks 2.0',
        icon: Stethoscope,
        hidden: !canConsult || isSuperAdmin || a.status === 'cancelled',
        onSelect: run(() => void navigate(`/appointments/${a.id}/consultation`)),
      },
      {
        label: 'Remarks',
        icon: MessageSquareText,
        hidden: !can('appointments.update'),
        onSelect: run(() => setStatusChange({ appointment: a, status: a.status, remarks: true })),
      },
      {
        label: 'BHRT',
        icon: HeartPulse,
        hidden: !canConsult || isSuperAdmin,
        onSelect: run(() => setClinical({ appointment: a, view: 'bhrt' })),
      },
      {
        label: 'Medical record',
        icon: FileText,
        hidden: !canConsult || isSuperAdmin,
        onSelect: run(() => setClinical({ appointment: a, view: 'records' })),
      },
      {
        label: 'Print',
        icon: Printer,
        hidden: isSuperAdmin,
        onSelect: run(() => void navigate(`/print/appointment/${a.id}`)),
      },
      {
        label: 'Edit',
        icon: Pencil,
        hidden: !can('appointments.update') || !open,
        onSelect: run(() => openForm(a, null)),
      },
      {
        label: 'Repeat visit',
        icon: Repeat,
        hidden: !can('appointments.create') || a.status !== 'completed',
        onSelect: run(() => openForm(null, a)),
      },
      {
        label: 'Complete',
        icon: CalendarCheck,
        separatorBefore: true,
        hidden: !can('appointments.update') || !open,
        onSelect: run(() => setStatusChange({ appointment: a, status: 'completed' })),
      },
      {
        label: 'Cancel',
        icon: CalendarX,
        hidden: !can('appointments.update') || !open,
        onSelect: run(() => setStatusChange({ appointment: a, status: 'cancelled' })),
      },
      {
        label: 'Delete',
        icon: Trash2,
        destructive: true,
        separatorBefore: true,
        hidden: !can('appointments.delete'),
        onSelect: run(() => setRemoving(a)),
      },
    ];
  };

  const target = editing ?? repeatOf;
  const dialogs = (
    <>
      <AppointmentFormSheet
        key={`${formKey}-${options.formKey ?? ''}`}
        appointment={editing}
        branchName={target ? options.branchName?.(target) : undefined}
        defaults={
          repeatOf
            ? {
                patientId: repeatOf.patientId,
                patientName: `${repeatOf.patient?.name ?? ''} · ${repeatOf.patient?.phone ?? ''}`,
                repeatOf: {
                  id: repeatOf.id,
                  label: `APP#${appointmentNumber(repeatOf)} · ${formatDate(repeatOf.date)} · ${repeatOf.doctor?.name ?? ''}`,
                },
              }
            : options.newDefaults
        }
        open={booking}
        onOpenChange={closeForm}
      />
      <StatusDialog change={statusChange} onClose={() => setStatusChange(null)} />
      <ClinicalSheet target={clinical} onClose={() => setClinical(null)} />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Delete appointment #${removing ? appointmentNumber(removing) : ''}?`}
        description="The appointment and its payments are removed from reports. This cannot be undone here."
        confirmLabel="Delete"
        destructive
        onConfirm={() =>
          removing
            ? remove(removing.id)
                .unwrap()
                .then(() => toast.success('Appointment deleted'))
                .catch(toastError)
            : undefined
        }
      />
    </>
  );

  return { actionsFor, dialogs, openNew: () => openForm(null, null) };
}

import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { branchStore } from '@/lib/auth/session';
import { patientIdLabel } from '@/components/shared/patient-id';
import { Letterhead, PrintField, PrintPage, PrintTable } from '@/components/shared/print-document';
import { useDocumentTitle } from '@/hooks/use-document-title';
import { doctorsApi } from '@redux/features/doctors';
import { formatDate, formatMoney } from '@/lib/format';
import { appointmentsApi } from '@redux/features/appointments';
import { appointmentNumber, METHOD_LABELS, MODE_LABELS, timeRange, VISIT_LABELS } from './constants';

export function AppointmentPrint() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  useState(() => {
    const branch = params.get('branch');
    if (branch) branchStore.setBookingBranch(branch);
    return branch;
  });
  const appointment = appointmentsApi.useDetail(id);
  const doctors = doctorsApi.useOptions();
  const patientName = appointment.data?.patient?.name.trim();
  useDocumentTitle(patientName ? `${patientName} - DSM Clinic` : null);

  return (
    <PrintPage
      paper="a5"
      isLoading={appointment.isLoading}
      error={appointment.error}
      onRetry={() => void appointment.refetch()}
    >
      {() => {
        const a = appointment.data;
        if (!a) return null;
        const doctor = doctors.data?.find((d) => d.id === a.doctorId);
        const total = a.payments.reduce((sum, p) => sum + Number(p.amount), 0);
        return (
          <div className="space-y-6">
            <Letterhead
              organization={
                a.branch
                  ? {
                      name: 'DSM Clinic',
                      lines: [`${a.branch.name}, ${a.branch.city}`, a.branch.address],
                    }
                  : undefined
              }
              title="Appointment Slip"
              subtitle={`Printed ${formatDate(new Date(), 'dd-MM-yyyy')}`}
            />
            <div className="grid grid-cols-2 gap-x-6 gap-y-3">
              <PrintField label="Doctor" value={a.doctor?.name} />
              <PrintField label="Phone" value={doctor?.phone} />
            </div>
            <h2 className="text-center text-xl font-semibold">Appointment No #{appointmentNumber(a)}</h2>
            <div className="grid grid-cols-2 gap-x-6 gap-y-3">
              <PrintField label="Name" value={a.patient?.name} />
              <PrintField label="Patient ID" value={patientIdLabel(a.patient?.patientNo)} />
              <PrintField label="Phone" value={a.patient?.phone} />
            </div>
            <div className="grid grid-cols-3 gap-x-6 gap-y-3">
              <PrintField label="Date" value={formatDate(a.date, 'dd-MM-yyyy')} />
              <PrintField label="Time" value={timeRange(a.timeFrom, a.timeTo)} />
              <PrintField label="Status" value={`${MODE_LABELS[a.mode]} · ${VISIT_LABELS[a.visitType]}`} />
            </div>
            {a.issues ? <PrintField label="Issues" value={a.issues} /> : null}
            {a.payments.length ? (
              <div className="space-y-2 border-t-2 border-double border-primary pt-4">
                <PrintTable
                  head={['Method', 'Date', 'Received in', 'Amount']}
                  rows={a.payments.map((p) => [
                    METHOD_LABELS[p.method],
                    formatDate(p.date, 'dd-MM-yyyy'),
                    p.accountSheet?.accountName ?? '—',
                    formatMoney(p.amount),
                  ])}
                  foot={['Total', '', '', formatMoney(total)]}
                />
              </div>
            ) : null}
          </div>
        );
      }}
    </PrintPage>
  );
}

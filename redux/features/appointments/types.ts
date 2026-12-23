import type { paths } from '@/lib/api/schema';
import type { Schemas } from '@/lib/api/types';
import type { ClinicGetResponse } from '@redux/features/patients/types';

export type Appointment = Schemas['Appointment'];
export type AppointmentDetail = Schemas['AppointmentDetail'];
export type AppointmentMeetingLink = Schemas['ChatMeetingLink'];
export type AppointmentInput = Schemas['CreateAppointment'];
export type AppointmentUpdate = Schemas['UpdateAppointment'];
export type AppointmentPayment = Schemas['AppointmentPayment'];
export type PaymentInput = Schemas['AppointmentPaymentInput'];
export type CalendarEntry = Schemas['CalendarEntry'];
export type AppointmentStatus = Appointment['status'];

export type AppointmentListPage = ClinicGetResponse<'/branch/appointments'>;
export type AllBranchesAppointmentPage = ClinicGetResponse<'/admin/appointments'>;
export type OtherBranchAppointmentPage = ClinicGetResponse<'/branch/appointments/other-branches'>;
export type OtherBranchAppointment = OtherBranchAppointmentPage['data'][number];
export type AllBranchesAppointment = AllBranchesAppointmentPage['data'][number];
export type BookingBranch = ClinicGetResponse<'/branch/appointments/booking-branches'>['data'][number];
export type BookingDoctor = ClinicGetResponse<'/branch/appointments/booking-doctors'>['data'][number];
export type BranchAccount = ClinicGetResponse<'/branch/appointments/branch-accounts'>['data'][number];
export type AllBranchesAppointmentSummary = ClinicGetResponse<'/admin/appointments/summary'>['data'];
export type AppointmentCalendar = ClinicGetResponse<'/branch/appointments/calendar'>['data'];
export type AppointmentSummary = Schemas['AppointmentSummary'];

export type AppointmentSummaryQuery = NonNullable<
  paths['/branch/appointments/summary']['get']['parameters']['query']
>;
export type AppointmentAttachmentUrl =
  ClinicGetResponse<'/branch/appointments/{id}/attachments/{attachmentId}/url'>['data'];
export type AppointmentMedicalRecordUrl =
  ClinicGetResponse<'/branch/appointments/{id}/medical-records/files/{fileId}/url'>['data'];
export type AppointmentPaymentProofUrl =
  ClinicGetResponse<'/branch/appointments/{id}/payments/{paymentId}/proof-url'>['data'];
export type AppointmentPatientLink = ClinicGetResponse<'/branch/appointments/{id}/patient-link'>['data'];
export type AppointmentReceivingAccounts = ClinicGetResponse<'/branch/account-sheets/options'>['data'];

export interface AppointmentCalendarQuery {
  from: string;
  to: string;
  doctorId?: string;
  status?: AppointmentStatus;
}

export interface BookAppointmentArg {
  body: AppointmentInput;
  medicalRecordFiles: File[];
  paymentProofs: File[];
  idempotencyKey?: string;
}

export interface ChangeAppointmentStatusArg {
  id: string;
  status: AppointmentStatus;
  remark: string | null;
  files: File[];
}

export interface SaveAppointmentPaymentArg {
  appointmentId: string;
  paymentId?: string;
  body: Omit<PaymentInput, 'proofIndex'>;
  proof: File | null;
  idempotencyKey?: string;
}

export type AppointmentRefund = Schemas['AppointmentRefund'];

export interface AddAppointmentRefundArg {
  appointmentId: string;
  idempotencyKey?: string;
  body: Schemas['AppointmentRefundInput'];
}

export interface RemoveAppointmentRefundArg {
  appointmentId: string;
  refundId: string;
}

export interface RemoveAppointmentPaymentArg {
  appointmentId: string;
  paymentId: string;
}

export interface RemoveAppointmentAttachmentArg {
  appointmentId: string;
  attachmentId: string;
}

export interface AppointmentFileArg {
  id: string;
  fileId: string;
}

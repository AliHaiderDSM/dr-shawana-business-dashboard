import type { Schemas } from '@/lib/api/types';
import type { ClinicGetResponse } from '@redux/features/patients/types';

export type PatientActivity = Schemas['PatientActivity'];
export type PatientActivityAppointment = PatientActivity['appointments'][number];
export type PatientActivitySale = PatientActivity['sales'][number];
export type PatientActivityCategory = PatientActivityAppointment['category'];

export type PatientActivitySearchResponse = ClinicGetResponse<'/admin/patient-activity'>['data'];
export type PatientActivityOption = PatientActivitySearchResponse[number];

export interface PatientActivityArg {
  patientId: string;
  category?: NonNullable<PatientActivityCategory>;
  branch?: boolean;
}

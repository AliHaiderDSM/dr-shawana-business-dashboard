import type { PageMeta, Schemas } from '@/lib/api/types';

export type VisitingDoctor = Schemas['VisitingDoctor'];
export type DoctorVisit = Schemas['DoctorVisit'];
export type DoctorVisitInput = Schemas['DoctorVisitInput'];
export type VisitingDoctorSummary = Schemas['VisitingDoctorSummary'];
export type VisitingDoctorFigures = Omit<VisitingDoctorSummary, 'period'>;
export type VisitingDoctorSale = Schemas['VisitingDoctorSale'];

export interface VisitingDoctorSalePage {
  data: VisitingDoctorSale[];
  meta: PageMeta;
}

export interface VisitingDoctorSummaryArg {
  doctorId: string;
  from?: string;
  to?: string;
  branchId?: string;
}

export interface VisitingDoctorSalesArg {
  doctorId: string;
  query: Record<string, unknown>;
}

export interface SaveDoctorVisitArg {
  doctorId: string;
  visitId?: string;
  body: DoctorVisitInput;
}

export interface RemoveDoctorVisitArg {
  doctorId: string;
  visitId: string;
}

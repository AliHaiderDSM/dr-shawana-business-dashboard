import type { paths } from '@/lib/api/schema';
import type { VisitingDoctorFigures } from '@redux/features/visiting-doctors';

interface PeriodAmount {
  count?: number;
  amount?: string;
  bills?: number;
  qty?: string;
  revenue?: string;
}

export interface DashboardData {
  date: string;
  month: string;
  period: { from: string; to: string };
  scope: 'branch' | 'all_branches';
  counts: { patients: number; products: number };
  sales?: { today: PeriodAmount; month: PeriodAmount };
  pendingDeliveries?: number;
  appointments?: { today: PeriodAmount; month: PeriodAmount };
  revenueSplit?: { month: string; sales: string; consultations: string };
  stock?: {
    today: { stockIn: string; stockOut: string };
    month: { stockIn: string; stockOut: string };
    lowStockCount: number;
  };
  charts: {
    year: number;
    months: string[];
    salesAmount?: string[];
    appointmentAmount?: string[];
    appointmentCount?: number[];
    productSales?: { product: string; qty: string[] }[];
  };
  byBranch?: {
    branch: string;
    name: string;
    salesMonth: string;
    officeSalesMonth: string;
    onlineSalesMonth: string;
    appointmentsMonth: string;
    appointments: number;
  }[];
  contribution?: {
    total: string;
    branches: {
      branch: string;
      name: string;
      amount: string;
      parts: {
        doctorId: string | null;
        doctor: string | null;
        amount: string;
        appointmentPay: string;
        officeSales: string;
        onlineSales: string;
        appointments?: number;
      }[];
    }[];
  };
  visitingDoctors?: VisitingDoctorFigures[];
  onlineSales?: { name: string; code: string; amount: string };
  doctorsByBranch?: {
    branch: string;
    name: string;
    doctors: {
      doctorId: string;
      doctor: string;
      commissionPercent: string;
      revenue: string;
      appointments: number;
      patientSales: string;
      commission: string;
      officeSales?: string;
      onlineSales?: string;
      bills?: { branch: string | null; amount: string }[];
    }[];
    otherOfficeSales?: {
      amount: string;
      sharedAmount: string;
      parts: { doctor: string | null; amount: string }[];
    };
  }[];
}

export type BookedTodayData =
  paths['/branch/dashboard/booked-today']['get']['responses'][200]['content']['application/json']['data'];

export interface DailyRevenueData {
  month: string;
  days: string[];
  salesAmount?: string[];
  appointmentAmount?: string[];
  appointmentCount?: number[];
}

export type TopProductsRange = 'today' | 'month' | 'year';

export interface TopProductsData {
  range: TopProductsRange;
  from: string;
  to: string;
  items: { product: string; qty: string }[];
}

export interface DashboardPeriod {
  from?: string;
  to?: string;
}

export interface DashboardArgs {
  year: number;
  from: string | null;
  to: string | null;
}

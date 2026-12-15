import type { PageMeta, Schemas } from '@/lib/api/types';

export type DiscountRequest = Schemas['DiscountRequest'];
export type DiscountRequestStatus = DiscountRequest['status'];
export type DiscountRequester = Schemas['DiscountRequester'];

export interface DiscountRequestsQuery {
  status?: DiscountRequestStatus;
  ids?: string[];
}

export interface DiscountRequestsArg {
  status: DiscountRequestStatus | null;
  ids: string | null;
}

export interface DiscountRequestsPageQuery {
  page?: number;
  pageSize?: number;
  status?: DiscountRequestStatus;
  requestedBy?: string;
  from?: string;
  to?: string;
  branchId?: string;
}

export interface DiscountRequestsPage {
  data: DiscountRequest[];
  meta: PageMeta;
}

export interface AskDiscountInput {
  productId?: string;
  bundleId?: string;
  qty?: string;
  saleAmount?: string;
  discountPercent: string;
  note?: string | null;
  patientId?: string;
  customerName?: string;
  purpose?: 'sale' | 'appointment';
  appointmentId?: string;
}

export interface DecideDiscountArgs {
  id: string;
  approve: boolean;
  note?: string | null;
}

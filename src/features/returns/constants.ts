import type { ReturnDisposition, ReturnReason } from '@redux/features/returns/types';

export const REASON_LABELS: Record<ReturnReason, string> = {
  damaged: 'Damaged on arrival',
  expired: 'Expired on arrival',
  wrong_item: 'Wrong item',
  customer_refused: 'Customer refused',
  not_delivered: 'Not delivered',
  other: 'Other',
  exchange: 'Exchange',
};

export const DISPOSITION_LABELS: Record<ReturnDisposition, string> = {
  pending: 'Awaiting inspection',
  quarantined: 'In quarantine',
  restocked: 'Back in stock',
  damaged: 'Damaged',
  expired: 'Expired',
  supplier: 'Sent to supplier',
  lab: 'At the lab',
};

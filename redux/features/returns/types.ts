import type { Schemas } from '@/lib/api/types';

export type LabReturnItem = Schemas['LabReturnItem'];
export type LabDecisionArgs = Schemas['LabReturnDecision'] & { itemId: string };

export type SaleReturn = Schemas['SaleReturn'];
export type ReturnItem = SaleReturn['items'][number];
export type ReturnReason = SaleReturn['reason'];
export type ReturnDisposition = ReturnItem['disposition'];
export type ReturnInput = Schemas['CreateSaleReturn'];

export type CreateReturnArgs = ReturnInput & { idempotencyKey?: string };
export type RefundInput = Schemas['ReturnRefundInput'];
export type Returnable = Schemas['ReturnableSale'];

export interface ResolveReturnItemArgs {
  returnId: string;
  itemId: string;
  disposition: Schemas['ResolveReturnItem']['disposition'];
  note: string | null;
}

export interface DecideReturnItemArgs {
  returnId: string;
  itemId: string;
  approve: boolean;
  note?: string | null;
  asSuperAdmin: boolean;
}

export interface SetReturnRefundArgs {
  returnId: string;
  refund: RefundInput | null;
}

export type SaleReplacement = Schemas['SaleReplacement'];
export type ReplacementStatus = SaleReplacement['status'];

export type CreateReplacementArgs = Schemas['CreateSaleReplacement'] & {
  returnId: string;
  idempotencyKey?: string;
  files?: File[];
};

export type ReplacementReason = Schemas['CreateDirectSaleReplacement']['reason'];

export type CreateSaleReplacementArgs = Schemas['CreateDirectSaleReplacement'] & {
  saleId: string;
  idempotencyKey?: string;
  files?: File[];
};

export interface DecideReplacementArgs {
  replacementId: string;
  approve: boolean;
  note?: string | null;
}

export type SaleReplaceable = Schemas['SaleReplaceable'];

export interface SendReplacementArgs {
  replacementId: string;
  date?: string;
  serials?: string[];
}

export type SaleExchange = Schemas['SaleExchange'];
export type ExchangeStatus = SaleExchange['status'];
export type SaleExchangeable = Schemas['SaleExchangeable'];
export type ExchangeQuote = Schemas['SaleExchangeQuote'];
export type ExchangeQuoteArgs = Schemas['ExchangeQuoteInput'] & { saleId: string };
export type CreateExchangeArgs = Schemas['CreateSaleExchange'] & { saleId: string; idempotencyKey?: string };

export interface DecideExchangeArgs {
  exchangeId: string;
  approve: boolean;
  note?: string | null;
}

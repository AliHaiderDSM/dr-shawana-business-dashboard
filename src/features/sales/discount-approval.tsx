import { BadgeCheck, BadgePercent, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { type DiscountRequest } from '@redux/features/discount-requests';

export const approvedDiscountLimit = (request: Pick<DiscountRequest, 'unitPrice' | 'discountPercent'>) =>
  (Number(request.unitPrice) * (Number(request.discountPercent) + 0.005)) / 100 + 0.005;

export function DiscountApproval({
  approval,
  asking,
  onAsk,
}: {
  approval: { needed: false } | { needed: true; request?: DiscountRequest };
  asking: boolean;
  onAsk: () => void;
}) {
  if (!approval.needed) return null;
  const request = approval.request;
  if (request?.status === 'approved') {
    return (
      <div className="mt-1 inline-flex items-center gap-1 text-xs text-success">
        <BadgeCheck className="size-3.5" />
        {request.requestNo} approved by {request.decidedBy?.name ?? 'Super Admin'}
      </div>
    );
  }
  if (request?.status === 'pending') {
    return (
      <div className="mt-1 inline-flex items-center gap-1 text-xs text-warning-soft-foreground">
        <Loader2 className="size-3.5 animate-spin" />
        {request.requestNo} · waiting for the Super Admin…
      </div>
    );
  }
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
      <span className={cn(request ? 'text-destructive' : 'text-muted-foreground')}>
        {request
          ? `Discount ${request.status === 'rejected' ? 'rejected' : request.status}${request.decisionNote ? `: ${request.decisionNote}` : ''}`
          : 'This discount needs the Super Admin'}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-6 px-2 text-xs"
        disabled={asking}
        onClick={onAsk}
      >
        {asking ? <Loader2 className="animate-spin" /> : <BadgePercent />}
        {request ? 'Ask again' : 'Ask for approval'}
      </Button>
    </div>
  );
}

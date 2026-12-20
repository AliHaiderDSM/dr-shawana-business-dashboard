import type { ReactElement } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export type Facts = [label: string, value: string][];

export function FactsTooltip({
  title,
  facts,
  children,
}: {
  title: string;
  facts: Facts;
  children: ReactElement;
}) {
  return (
    <Tooltip delayDuration={0} disableHoverableContent>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        side="top"
        sideOffset={4}
        className="pointer-events-none min-w-56 space-y-1 py-2 data-[state=closed]:animate-none"
      >
        <div className="font-semibold">{title}</div>
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-6">
            <span className="opacity-75">{label}</span>
            <span className="font-medium tabular-nums">{value}</span>
          </div>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}

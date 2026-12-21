import { PhoneOff, Smartphone, SmartphoneNfc } from 'lucide-react';
import type { components } from '@/lib/api/schema';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

type AppAccess = components['schemas']['AppointmentPatientApp'];

const LOOKS = {
  active: { Icon: SmartphoneNfc, tone: 'text-success', label: 'Uses the app' },
  invited: { Icon: Smartphone, tone: 'text-warning', label: 'App code given, not logged in yet' },
  disabled: { Icon: PhoneOff, tone: 'text-muted-foreground', label: 'App access turned off' },
} as const;

export function PatientAppIcon({
  app,
  className,
}: {
  app: AppAccess | null | undefined;
  className?: string;
}) {
  if (!app || app.status === 'not_invited') return null;
  const { Icon, tone, label } = LOOKS[app.status];
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span role="img" aria-label={label} className={cn('inline-flex shrink-0', tone, className)}>
          <Icon className="size-3.5" />
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <div>{label}</div>
        {app.lastLoginAt ? (
          <div className="opacity-80">Last login {formatDateTime(app.lastLoginAt)}</div>
        ) : null}
      </TooltipContent>
    </Tooltip>
  );
}

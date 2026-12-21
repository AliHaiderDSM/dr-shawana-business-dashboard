import type { ReactElement } from 'react';
import { PhoneOff, Smartphone, SmartphoneNfc } from 'lucide-react';
import type { components } from '@/lib/api/schema';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

type AppAccess = components['schemas']['AppointmentPatientApp'];
type Shown = Exclude<AppAccess['status'], 'not_invited'>;

const LOOKS: Record<
  Shown,
  { Icon: typeof Smartphone; tone: string; badge: string; label: string; short: string; long: string }
> = {
  active: {
    Icon: SmartphoneNfc,
    tone: 'text-success',
    badge: 'border-success/40 bg-success-soft text-success-soft-foreground',
    label: 'Uses the app',
    short: 'App',
    long: 'Using app',
  },
  invited: {
    Icon: Smartphone,
    tone: 'text-warning',
    badge: 'border-warning/40 bg-warning-soft text-warning-soft-foreground',
    label: 'App code given, not logged in yet',
    short: 'Code',
    long: 'Code given',
  },
  disabled: {
    Icon: PhoneOff,
    tone: 'text-muted-foreground',
    badge: 'border-border bg-muted text-muted-foreground',
    label: 'App access turned off',
    short: 'App off',
    long: 'Turned off',
  },
};

export const APP_STATUS_LABELS: Record<AppAccess['status'], string> = {
  active: LOOKS.active.long,
  invited: LOOKS.invited.long,
  disabled: LOOKS.disabled.long,
  not_invited: 'Not invited',
};

const shown = (app: AppAccess | null | undefined): app is AppAccess & { status: Shown } =>
  Boolean(app && app.status !== 'not_invited');

function AppTooltip({ app, children }: { app: AppAccess & { status: Shown }; children: ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>
        <div>{LOOKS[app.status].label}</div>
        {app.lastLoginAt ? (
          <div className="opacity-80">Last login {formatDateTime(app.lastLoginAt)}</div>
        ) : null}
      </TooltipContent>
    </Tooltip>
  );
}

export function PatientAppIcon({
  app,
  className,
}: {
  app: AppAccess | null | undefined;
  className?: string;
}) {
  if (!shown(app)) return null;
  const { Icon, tone, label } = LOOKS[app.status];
  return (
    <AppTooltip app={app}>
      <span role="img" aria-label={label} className={cn('inline-flex shrink-0', tone, className)}>
        <Icon className="size-3.5" />
      </span>
    </AppTooltip>
  );
}

export function PatientAppBadge({
  app,
  compact,
  className,
}: {
  app: AppAccess | null | undefined;
  compact?: boolean;
  className?: string;
}) {
  if (!shown(app)) return compact ? null : <span className="text-muted-foreground">—</span>;
  const { Icon, badge, label, short, long } = LOOKS[app.status];
  return (
    <AppTooltip app={app}>
      <span
        aria-label={label}
        className={cn(
          'inline-flex shrink-0 items-center gap-1 rounded-full border font-medium whitespace-nowrap',
          compact ? 'px-1.5 py-px text-[10px] leading-none' : 'px-2 py-0.5 text-xs',
          badge,
          className,
        )}
      >
        <Icon className={compact ? 'size-3' : 'size-3.5'} />
        {compact ? short : long}
      </span>
    </AppTooltip>
  );
}

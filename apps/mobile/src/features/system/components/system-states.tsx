/**
 * @file System state UI screens & global banners (8.1 Offline, 8.5 Session Expired, 8.7 Notif Denied, 8.8 Success, 8.9 Maintenance).
 */
import { BellOff, CheckCircle2, LogIn, WifiOff, Wrench } from 'lucide-react';
import { type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell } from '../../../components/layout';
import { Banner, Button, Card } from '../../../components/ui';
import { useSyncStore } from '../../../sync';

/**
 * 8.1 Offline notice banner shown automatically when device connectivity is offline.
 */
export function OfflineBanner(): ReactElement | null {
  const status = useSyncStore((s) => s.status);
  const pendingCount = useSyncStore((s) => s.pendingCount);
  if (status !== 'offline') return null;

  return (
    <div className="mx-auto max-w-md px-page-margin pt-2">
      <Banner
        tone="warning"
        title="You're offline"
        description={
          pendingCount > 0
            ? `${pendingCount} changes queued safely and will sync when reconnected.`
            : 'Using local encrypted SQLite and food library.'
        }
      />
    </div>
  );
}

/**
 * 8.5 Session expired screen prompting clean re-authentication while preserving local data.
 */
export function SessionExpiredScreen(): ReactElement {
  const navigate = useNavigate();

  return (
    <PageShell className="flex flex-col justify-center">
      <Card className="flex flex-col items-center gap-4 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-warning-bg text-warning">
          <WifiOff className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-ink">Session expired</h1>
        <p className="text-xs leading-relaxed text-ink-muted">
          Your refresh token expired or was revoked for security. All local meals and body logs are
          safe on this device.
        </p>
        <Button
          fullWidth
          leftIcon={<LogIn className="h-4 w-4" />}
          onClick={() => navigate('/auth/login')}
        >
          Sign in again
        </Button>
        <Button variant="secondary" fullWidth onClick={() => navigate('/today')}>
          Continue offline
        </Button>
      </Card>
    </PageShell>
  );
}

/**
 * 8.7 Banner displayed when Android / OS notification permission is denied.
 */
export function NotificationDeniedBanner({
  onRequestPermission,
}: {
  onRequestPermission?: () => void;
}): ReactElement {
  return (
    <Banner
      tone="warning"
      title="Notifications are disabled"
      description="Enable notification permission in Android settings to receive meal or hydration reminders."
      actionLabel={onRequestPermission ? 'Open permission check' : undefined}
      onAction={onRequestPermission}
    />
  );
}

/**
 * 8.8 Reusable confirmation / success card component.
 */
export function SuccessStateCard({
  title,
  description,
  ctaLabel,
  onCta,
}: {
  title: string;
  description: string;
  ctaLabel?: string;
  onCta?: () => void;
}): ReactElement {
  return (
    <Card className="flex flex-col items-center gap-3 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-success-bg text-success">
        <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
      </div>
      <h2 className="font-display text-xl font-extrabold text-ink">{title}</h2>
      <p className="text-xs text-ink-muted">{description}</p>
      {ctaLabel && onCta ? (
        <Button fullWidth onClick={onCta}>
          {ctaLabel}
        </Button>
      ) : null}
    </Card>
  );
}

/**
 * 8.9 Server maintenance / app update available notice screen.
 */
export function MaintenanceUpdateScreen(): ReactElement {
  const navigate = useNavigate();

  return (
    <PageShell className="flex flex-col justify-center">
      <Card className="flex flex-col items-center gap-4 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary">
          <Wrench className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-ink">Cloud sync maintenance</h1>
        <p className="text-xs leading-relaxed text-ink-muted">
          Backend sync is undergoing brief maintenance. Keep logging offline seamlessly — changes
          will sync automatically once ready.
        </p>
        <Button fullWidth onClick={() => navigate('/today')}>
          Back to Today
        </Button>
      </Card>
    </PageShell>
  );
}

export { BellOff };

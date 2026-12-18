import { AlertTriangle, ArrowLeft, Compass, Hammer, RotateCw } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useLocation, useRouteError } from 'react-router';
import { EmptyState } from '@/components/shared/empty-state';
import { errorMessage, ForbiddenState } from '@/components/shared/error-state';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import type { MenuItem } from '@/lib/permissions/menu';

function BackHome() {
  return (
    <Button asChild variant="outline" size="sm">
      <Link to="/">
        <ArrowLeft />
        Back to dashboard
      </Link>
    </Button>
  );
}

export function NotFoundPage() {
  return (
    <EmptyState
      icon={Compass}
      className="min-h-[60vh]"
      title="Page not found"
      description="The page you opened does not exist or was moved."
      action={<BackHome />}
    />
  );
}

const RELOADED_KEY = 'dsm.reloadedFor';
const RELOAD_GAP_MS = 60_000;
const STALE_BUILD =
  /dynamically imported module|Importing a module script failed|error loading dynamically|Unable to preload CSS/i;

export function reloadForNewBuild(path: string) {
  try {
    const [lastPath, lastAt] = (window.sessionStorage.getItem(RELOADED_KEY) ?? '').split('|');
    if (lastPath === path && Date.now() - Number(lastAt) < RELOAD_GAP_MS) return false;
    window.sessionStorage.setItem(RELOADED_KEY, `${path}|${Date.now()}`);
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

export function RouteErrorPage() {
  const error = useRouteError();
  const { pathname } = useLocation();
  const staleBuild = STALE_BUILD.test(errorMessage(error));
  useEffect(() => {
    if (staleBuild) reloadForNewBuild(pathname);
  }, [staleBuild, pathname]);
  return (
    <EmptyState
      icon={AlertTriangle}
      className="min-h-[60vh]"
      title={staleBuild ? 'The dashboard was updated' : 'This page could not open'}
      description={
        staleBuild
          ? 'A newer version is available. Reload the page to continue.'
          : `${errorMessage(error)}. Reload the page, or go back and try again.`
      }
      action={
        <div className="flex gap-2">
          <Button size="sm" onClick={() => window.location.reload()}>
            <RotateCw />
            Reload
          </Button>
          <BackHome />
        </div>
      }
    />
  );
}

export function ForbiddenPage() {
  return <ForbiddenState className="min-h-[60vh]" />;
}

export function ComingSoonPage({ item }: { item: MenuItem }) {
  return (
    <>
      <PageHeader title={item.label} />
      <div className="rounded-xl border bg-card shadow-xs">
        <EmptyState
          icon={Hammer}
          title={`${item.label} is on its way`}
          description={`This screen is built in dashboard phase ${item.phase}. The API is ready; the screen comes next.`}
          action={<BackHome />}
        />
      </div>
    </>
  );
}

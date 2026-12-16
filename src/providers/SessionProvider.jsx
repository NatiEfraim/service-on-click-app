'use client';
import { clearRepeat } from '@/features/requester/repeatRequest';
import { clearAllDrafts } from '@/features/requester/requestDraft';
import { resetAccessibilityMode } from '@/lib/accessibilityMode';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Countdown } from '@/components/ui/Countdown';
import { StartupLoading } from '@/components/ui/StartupLoading';
import { ForbiddenPage, ServerErrorPage } from '@/components/ui/StatusPage';
import { connectionFacts, isConnectionError } from '@/lib/statusFacts';
import { RequesterHome } from '@/features/requester/RequesterHome';
import { ApiError, retryAfterMs, setUnauthorizedHandler } from '@/lib/api/client';
import { authApi, startupApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

import { APP_NAME, DEV_LOGIN, LOGIN_URL } from '@/lib/config';
import { isRequesterPath, canAct as userCanAct, can as userCan } from '@/lib/nav';
import { useCountdown } from '@/lib/useCountdown';
import { endViewAs } from '@/lib/viewAs';

const SessionContext = createContext(null);

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession must be used inside <SessionProvider>');
  return session;
}

let redirecting = false;

function redirectToLogin() {
  if (typeof window === 'undefined' || window.location.pathname.startsWith('/login') || redirecting) return;
  redirecting = true;
  if (!DEV_LOGIN && LOGIN_URL) {
    window.location.assign(LOGIN_URL);
    return;
  }
  const next = window.location.pathname + window.location.search;
  const params = new URLSearchParams({ expired: '1' });
  if (next && next !== '/') params.set('next', next);
  // A new document discards session-scoped UI and query state on expiry.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/login?${params.toString()}`);
}

export function SessionProvider({ children }) {
  const client = useQueryClient();
  const pathname = usePathname();

  const meQuery = useQuery({ queryKey: keys.me, queryFn: ({ signal }) => startupApi.me(signal), staleTime: Infinity, retry: false });
  const catalogQuery = useQuery({ queryKey: keys.catalog, queryFn: ({ signal }) => startupApi.catalog(signal), staleTime: Infinity, retry: false, enabled: meQuery.isSuccess });

  useEffect(() => {
    setUnauthorizedHandler(() => {
      redirectToLogin();
      client.cancelQueries();
    });
    return () => setUnauthorizedHandler(null);
  }, [client]);

  const me = meQuery.data;
  const catalog = catalogQuery.data;

  const refreshCatalog = useCallback(async () => {
    await client.invalidateQueries({ queryKey: keys.catalog });
  }, [client]);

  const signOut = useCallback(async () => {
    // Logout must use the real session, even if its previous preview permission was revoked.
    endViewAs({ reload: false });
    try {
      await authApi.logout();
    } catch {
    }
    clearRepeat();
    clearAllDrafts();
    resetAccessibilityMode();
    client.clear();
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/login');
  }, [client]);

  const session = useMemo(() => {
    if (!me || !catalog) return null;
    return {
      me,
      catalog,
      can: (capability) => userCan(me, capability),
      canAct: userCanAct(me),
      typeName: (id) => catalog.booking_types.find((type) => type.id === id)?.display_name ?? `תחום ${id}`,
      unitName: (id) => (id == null ? 'ללא שיוך ליחידה' : (catalog.units.find((unit) => unit.id === id)?.name ?? `יחידה ${id}`)),
      departmentName: (id) => (id == null ? null : (catalog.departments?.find((department) => department.id === id)?.name ?? null)),
      statusLabel: (id) => catalog.statuses.find((status) => status.id === id)?.display_name ?? `סטטוס ${id}`,
      refreshCatalog,
      signOut,
    };
  }, [me, catalog, refreshCatalog, signOut]);

  const error = meQuery.error ?? catalogQuery.error;

  const throttled = error instanceof ApiError && error.throttled;
  const failedAt = meQuery.error ? meQuery.errorUpdatedAt : catalogQuery.errorUpdatedAt;
  const secondsLeft = useCountdown(throttled ? failedAt + retryAfterMs(error.retryAfter) : null, () => {
    if (meQuery.error) void meQuery.refetch();
    else void catalogQuery.refetch();
  });

  if (session) return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;

  if (error) {
    if (throttled) {
      return (
        <div className="login-wrap">
          <div className="login-card waiting" role="alert">
            <div className="login-brand">
              <div>
                <b>{APP_NAME}</b>
                <span>ניהול ובקרה</span>
              </div>
            </div>
            <Countdown seconds={secondsLeft} />
            <h1>יותר מדי בקשות בזמן קצר</h1>
            <p className="login-hint">השרת ביקש להמתין רגע. המערכת תיטען מחדש אוטומטית בסוף הספירה - אין צורך לרענן את הדף.</p>
            <div className="login-actions">
              <Button icon="logout" onClick={() => void signOut()}>
                התנתקות
              </Button>
            </div>
          </div>
        </div>
      );
    }

    const denied = error instanceof ApiError && error.denied;
    if (!denied) {
      const connection = isConnectionError(error);
      return (
        <ServerErrorPage
          connection={connection}
          title={connection ? undefined : 'לא ניתן להתחבר למערכת'}
          lead={connection ? undefined : 'הכניסה למערכת נכשלה. אפשר לנסות שוב, או להתנתק ולהתחבר מחדש.'}
          facts={connection ? connectionFacts(error) : [{ label: 'הודעת השרת', value: error?.message || null }]}
          // only what failed: the catalog waits for /me (enabled: meQuery.isSuccess) and follows it on its own
          onRetry={() => void (meQuery.isError ? meQuery.refetch() : catalogQuery.refetch())}
          onSignOut={signOut}
        />
      );
    }
    const card = <ForbiddenPage standalone lead="החשבון שלך אינו משויך לתפקיד ניהולי. אם זו טעות, פנו למפקד המחנה או למנהל המערכת." onSignOut={signOut} />;
    // a requester-only user: their own home lives on /; any other (management) route is a 403, not the home under the wrong URL
    return isRequesterPath(pathname) ? <RequesterHome onSignOut={signOut} fallback={card} /> : <ForbiddenPage standalone onSignOut={signOut} />;
  }

  return <StartupLoading />;
}

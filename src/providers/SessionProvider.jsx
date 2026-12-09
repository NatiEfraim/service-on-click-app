'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/Button';
import { Countdown } from '@/components/ui/Countdown';
import { StartupLoading } from '@/components/ui/StartupLoading';
import { RequesterHome } from '@/features/requester/RequesterHome';
import { ApiError, retryAfterMs, setUnauthorizedHandler } from '@/lib/api/client';
import { authApi, startupApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

import { APP_NAME, DEV_LOGIN, LOGIN_URL } from '@/lib/config';
import { canAct as userCanAct, can as userCan } from '@/lib/nav';
import { useCountdown } from '@/lib/useCountdown';

const SessionContext = createContext(null);

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession must be used inside <SessionProvider>');
  return session;
}

let redirecting = false;

export function redirectToLogin() {
  if (typeof window === 'undefined' || window.location.pathname.startsWith('/login') || redirecting) return;
  redirecting = true;
  if (!DEV_LOGIN && LOGIN_URL) {
    window.location.assign(LOGIN_URL);
    return;
  }
  const next = window.location.pathname + window.location.search;
  const params = new URLSearchParams({ expired: '1' });
  if (next && next !== '/') params.set('next', next);
  window.location.assign(`/login?${params.toString()}`);
}

function FullPage({ children }) {
  return <div className="login-wrap">{children}</div>;
}

export function SessionProvider({ children }) {
  const client = useQueryClient();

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
    try {
      await authApi.logout();
    } catch {
    }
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
    const denied = error instanceof ApiError && error.denied;
    let title = 'לא ניתן להתחבר למערכת';
    let hint = error instanceof ApiError ? error.message : 'אירעה שגיאה. נסו שוב.';
    if (denied) {
      title = 'אין לך הרשאה להשתמש במערכת הניהול';
      hint = 'החשבון שלך אינו משויך לתפקיד ניהולי. אם זו טעות, יש לפנות למפקד המחנה או למנהל המערכת.';
    } else if (throttled) {
      title = 'יותר מדי בקשות בזמן קצר';
      hint = 'השרת ביקש להמתין רגע. המערכת תיטען מחדש אוטומטית בסוף הספירה - אין צורך לרענן את הדף.';
    }
    const card = (
      <FullPage>
        <div className={`login-card${throttled ? ' waiting' : ''}`} role="alert">
          <div className="login-brand">
            <div>
              <b>{APP_NAME}</b>
              <span>ניהול ובקרה</span>
            </div>
          </div>
          {throttled ? <Countdown seconds={secondsLeft} /> : null}
          <h1>{title}</h1>
          <p className="login-hint">{hint}</p>
          <div className="login-actions">
            {!denied && !throttled ? (
              <Button
                variant="primary"
                onClick={() => {
                  void meQuery.refetch();
                  void catalogQuery.refetch();
                }}
              >
                נסו שוב
              </Button>
            ) : null}
            <Button icon="logout" onClick={() => void signOut()}>
              התנתקות
            </Button>
          </div>
        </div>
      </FullPage>
    );
    return denied ? <RequesterHome onSignOut={signOut} fallback={card} /> : card;
  }

  return <StartupLoading />;
}


'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from 'react';

import { Button } from '@/components/ui/Button';
import { StartupLoading } from '@/components/ui/StartupLoading';
import { RequesterHome } from '@/features/requester/RequesterHome';

import {
  ApiError,
  retryAfterMs,
  setUnauthorizedHandler,
} from '@/lib/api/client';

import { authApi, startupApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { APP_NAME, DEV_LOGIN, LOGIN_URL } from '@/lib/config';
import { canAct as userCanAct, can as userCan } from '@/lib/nav';

import { useCountdown } from '@/lib/useCountdown';
import SupportBot from '@/features/support/SupportBot';

const SessionContext = createContext(null);

export function useSession() {
  const session = useContext(SessionContext);

  if (!session) {
    throw new Error(
      'useSession must be used inside <SessionProvider>'
    );
  }

  return session;
}

let redirecting = false;

export function redirectToLogin() {
  if (
    typeof window === 'undefined' ||
    window.location.pathname.startsWith('/login') ||
    redirecting
  ) {
    return;
  }

  redirecting = true;

  if (!DEV_LOGIN && LOGIN_URL) {
    window.location.assign(LOGIN_URL);
    return;
  }

  const next =
    window.location.pathname + window.location.search;

  const params = new URLSearchParams({
    expired: '1',
  });

  if (next && next !== '/') {
    params.set('next', next);
  }

  window.location.assign(`/login?${params.toString()}`);
}

export function SessionProvider({ children }) {
  const client = useQueryClient();

  const meQuery = useQuery({
    queryKey: keys.me,
    queryFn: ({ signal }) => startupApi.me(signal),
    staleTime: Infinity,
    retry: false,
  });

  const catalogQuery = useQuery({
    queryKey: keys.catalog,
    queryFn: ({ signal }) => startupApi.catalog(signal),
    staleTime: Infinity,
    retry: false,
    enabled: meQuery.isSuccess,
  });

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
    await client.invalidateQueries({
      queryKey: keys.catalog,
    });
  }, [client]);

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Continue local logout even if the request fails.
    }

    client.clear();

    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/login');
  }, [client]);

  const session = useMemo(() => {
    if (!me || !catalog) {
      return null;
    }

    return {
      me,
      catalog,

      can: (capability) => userCan(me, capability),

      canAct: userCanAct(me),

      typeName: (id) =>
        catalog.booking_types.find(
          (type) => type.id === id
        )?.display_name ?? `תחום ${id}`,

      unitName: (id) =>
        id == null
          ? 'ללא שיוך ליחידה'
          : catalog.units.find(
              (unit) => unit.id === id
            )?.name ?? `יחידה ${id}`,

      departmentName: (id) =>
        id == null
          ? null
          : catalog.departments?.find(
              (department) => department.id === id
            )?.name ?? null,

      statusLabel: (id) =>
        catalog.statuses.find(
          (status) => status.id === id
        )?.display_name ?? `סטטוס ${id}`,

      refreshCatalog,
      signOut,
    };
  }, [me, catalog, refreshCatalog, signOut]);

  const error = meQuery.error ?? catalogQuery.error;

  const throttled =
    error instanceof ApiError && error.throttled;

  const failedAt = meQuery.error
    ? meQuery.errorUpdatedAt
    : catalogQuery.errorUpdatedAt;

  useCountdown(
    throttled
      ? failedAt + retryAfterMs(error.retryAfter)
      : null,
    () => {
      if (meQuery.error) {
        void meQuery.refetch();
      } else {
        void catalogQuery.refetch();
      }
    }
  );

  if (session) {
    return (
      <SessionContext.Provider value={session}>
        {children}
        <SupportBot me={me} />
      </SessionContext.Provider>
    );
  }

  if (error) {
    const denied =
      error instanceof ApiError && error.denied;

    const card = (
      <div className="login-wrap">
        <div className="login-card" role="alert">
          <div className="login-brand">
            <div>
              <b>{APP_NAME}</b>
              <span>ניהול ובקרה</span>
            </div>
          </div>

          <h1>
            {denied
              ? 'אין לך הרשאה להשתמש במערכת הניהול'
              : 'לא ניתן להתחבר למערכת'}
          </h1>

          <p className="login-hint">
            {denied
              ? 'החשבון שלך אינו משויך לתפקיד ניהולי. אם זו טעות, יש לפנות למפקד המחנה או למנהל המערכת.'
              : error instanceof ApiError
                ? error.message
                : 'אירעה שגיאה. נסו שוב.'}
          </p>

          <div style={{ display: 'flex', gap: 8 }}>
            {!denied ? (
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

            <Button
              icon="logout"
              onClick={() => void signOut()}
            >
              התנתקות
            </Button>
          </div>
        </div>
      </div>
    );

    return denied ? (
      <RequesterHome
        onSignOut={signOut}
        fallback={card}
      />
    ) : (
      card
    );
  }

  return <StartupLoading />;
}

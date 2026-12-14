'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@/lib/api/client';
import { authApi, requesterApi } from '@/lib/api/endpoints';
import { ADFS_URL } from '@/lib/config';
import { createLoginGate, signInWithAdfs } from './adfsSignIn';

const LOCK_NAME = 'soc:adfs-login';

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, Math.max(0, ms));
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/** GET /user: is the cookie this browser holds still a live session? A 401 here is not counted by the API's rate limit. */
async function currentSession(signal) {
  try {
    await requesterApi.user(signal);
    return 'in';
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof ApiError && error.throttled) return { retryAfter: error.retryAfter };
    return 'out';
  }
}

/** A fresh one-time token: load the ADFS page in a hidden frame and take the token it posts to this window. */
function adfsToken(signal) {
  return new Promise((resolve, reject) => {
    const origin = new URL(ADFS_URL).origin;
    const frame = document.createElement('iframe');
    const finish = () => {
      window.removeEventListener('message', onMessage);
      signal.removeEventListener('abort', onAbort);
      frame.remove();
    };
    function onMessage(event) {
      if (event.origin !== origin || typeof event.data !== 'string' || !event.data) return;
      finish();
      resolve(event.data);
    }
    function onAbort() {
      finish();
      reject(signal.reason);
    }
    window.addEventListener('message', onMessage);
    signal.addEventListener('abort', onAbort, { once: true });

    frame.title = 'ADFS';
    frame.hidden = true;
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = 'position:absolute;width:0;height:0;border:0';
    frame.src = `${ADFS_URL}/api/token`;
    document.body.append(frame);
  });
}

/** Tabs take turns to log in (Web Locks; a tab that closes or reloads gives its turn back). Without it (plain http), no turns. */
function oneTabAtATime(task, signal) {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  return locks?.request ? locks.request(LOCK_NAME, { signal }, task) : task();
}

/**
 * Signs in through ADFS when the session is gone (see adfsSignIn.js for how refreshes and tabs are kept from flooding
 * POST /login). state: 'off' | 'checking' | 'waiting' | 'signing-in' | 'throttled' (until = when it tries again) |
 * 'paused' (a login just made is already gone: ask before another) | 'failed' (error). retry() starts over on request.
 */
export function useAdfsLogin(onSignedIn) {
  const [step, setStep] = useState(() => ({ step: ADFS_URL ? 'checking' : 'off' }));
  const [error, setError] = useState('');
  const [run, setRun] = useState({ count: 0, force: false });
  const signedIn = useRef(onSignedIn);
  useEffect(() => {
    signedIn.current = onSignedIn;
  });

  useEffect(() => {
    if (!ADFS_URL) return undefined;
    const controller = new AbortController();
    signInWithAdfs({
      gate: createLoginGate(),
      session: currentSession,
      adfsToken,
      login: authApi.loginWithToken,
      lock: oneTabAtATime,
      sleep,
      onStep: setStep,
      force: run.force,
      signal: controller.signal,
    }).then(
      (outcome) => {
        if (controller.signal.aborted) return;
        if (outcome === 'signed-in') signedIn.current();
        else setStep({ step: 'paused' });
      },
      (e) => {
        if (controller.signal.aborted) return;
        setError(e instanceof ApiError ? e.message : 'ההתחברות נכשלה.');
        setStep({ step: 'failed' });
      },
    );
    return () => controller.abort();
  }, [run]);

  const retry = useCallback(() => {
    setError('');
    setStep({ step: 'checking' });
    setRun((current) => ({ count: current.count + 1, force: true }));
  }, []);

  return { state: step.step, until: step.until ?? null, error, retry };
}

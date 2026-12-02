'use client';

import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@/lib/api/client';
import { authApi } from '@/lib/api/endpoints';
import { ADFS_URL } from '@/lib/config';

export function useAdfsLogin(onSignedIn) {
  const [state, setState] = useState(ADFS_URL ? 'waiting' : 'off');
  const [error, setError] = useState('');
  const done = useRef(false);
  const signedIn = useRef(onSignedIn);
  useEffect(() => {
    signedIn.current = onSignedIn;
  });

  useEffect(() => {
    if (!ADFS_URL) return;
    const origin = new URL(ADFS_URL).origin;
    const onMessage = async (event) => {
      if (event.origin !== origin || typeof event.data !== 'string' || !event.data || done.current) return;
      done.current = true;
      setState('signing-in');
      try {
        await authApi.loginWithToken(event.data);
        signedIn.current();
      } catch (e) {
        done.current = false;
        setError(e instanceof ApiError ? e.message : 'ההתחברות נכשלה.');
        setState('failed');
      }
    };
    window.addEventListener('message', onMessage);

    const frame = document.createElement('iframe');
    frame.title = 'ADFS';
    frame.hidden = true;
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = 'position:absolute;width:0;height:0;border:0';
    frame.src = `${ADFS_URL}/api/token`;
    document.body.append(frame);

    return () => {
      window.removeEventListener('message', onMessage);
      frame.remove();
    };
  }, []);

  return { state, error };
}

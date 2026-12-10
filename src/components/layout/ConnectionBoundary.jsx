'use client';

import { useEffect, useRef, useState } from 'react';
import { onlineManager } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { useOverlay } from '@/components/ui/overlay';
import OfflineStatusPage from '@/components/ui/status/OfflineStatusPage';
import { watchBrowserConnection } from '@/lib/connectionStatus';
import s from './connection.module.css';

function DisconnectedScreen({ checkConnection }) {
  const ref = useRef(null);
  const retry = useRef(null);
  const [message, setMessage] = useState('');
  // Uses the shared focus stack, so an already-open form/dialog stays mounted but cannot steal keyboard input.
  useOverlay(ref, { initialFocus: retry });

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  function check() {
    if (!checkConnection()) setMessage('עדיין אין חיבור לרשת. המסך הקודם נשמר ויוצג אוטומטית כשהחיבור יחזור.');
  }

  return <div ref={ref} className={s.offline} role="dialog" aria-modal="true" aria-label="החיבור לרשת נותק" tabIndex={-1}>
    <OfflineStatusPage
      connection
      brandHref={null}
      title="החיבור לרשת נותק."
      lead="המסך שבו היית נשמר. כשהחיבור יחזור, נחזיר אותך אליו אוטומטית — בלי לטעון מחדש את האתר."
      actions={<Button ref={retry} variant="primary" icon="sync" onClick={check}>בדיקת החיבור</Button>}
      note="אין צורך לרענן את הדף או לסגור את הדפדפן. אפשר לשחק בינתיים."
    />
    {message && <p className={s.message} role="status">{message}</p>}
  </div>;
}

/** Keep the exact same route subtree mounted during an outage; the temporary game is only a covering layer. */
export function ConnectionBoundary({ children }) {
  const [online, setOnline] = useState(true);
  const monitor = useRef(null);

  useEffect(() => {
    const observer = watchBrowserConnection((connected) => {
      onlineManager.setOnline(connected);
      setOnline(connected);
    });
    monitor.current = observer;
    return () => { observer.stop(); monitor.current = null; };
  }, []);

  return <>
    <div className={s.content} inert={!online ? true : undefined} aria-hidden={!online ? true : undefined}>{children}</div>
    {!online && <DisconnectedScreen checkConnection={() => monitor.current?.check() ?? false} />}
  </>;
}

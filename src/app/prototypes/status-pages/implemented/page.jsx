'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ForbiddenPage, NotFoundPage, ServerErrorPage } from '@/components/ui/StatusPage';

/** Uses the real components, with local-only recovery feedback so testing never triggers a real server error. */
export default function ImplementedStatusPreview() {
  const [code, setCode] = useState(403);
  const [retries, setRetries] = useState(0);
  return <>
    <nav aria-label="בדיקת דפי השגיאה המוטמעים" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap', padding: '18px 12px' }}>
      <span className="muted small">בדיקת הדפים המוטמעים:</span>
      {[403, 404, 500].map((value) => <button type="button" key={value} className={`btn sm${value === code ? ' primary' : ''}`} aria-pressed={value === code} onClick={() => { setCode(value); setRetries(0); }}>{value}</button>)}
      <Link className="btn sm ghost" href="/prototypes/status-pages">למעבדת העיצוב</Link>
      {retries > 0 && <span role="status" className="small muted">פעולת הניסיון החוזר הופעלה {retries} פעמים בהדגמה.</span>}
    </nav>
    {code === 403 ? <ForbiddenPage key={code} standalone /> : code === 404 ? <NotFoundPage key={code} /> : <ServerErrorPage key={code} connection={false} onRetry={() => setRetries((n) => n + 1)} />}
  </>;
}

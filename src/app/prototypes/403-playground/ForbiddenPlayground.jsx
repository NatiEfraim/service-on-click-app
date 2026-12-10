'use client';

import Link from 'next/link';
import { ForbiddenPage } from '@/components/ui/StatusPage';

// The prototype now points at the promoted component, so its interactions cannot drift from the live 403.
export default function ForbiddenPlayground() {
  return <>
    <nav aria-label="תצוגת דף 403" style={{ display: 'flex', justifyContent: 'center', gap: 14, alignItems: 'center', padding: 12 }}>
      <span className="small muted">תצוגת דף 403 המוטמע במערכת</span>
      <Link className="btn sm ghost" href="/prototypes/status-pages">חזרה למעבדה</Link>
    </nav>
    <ForbiddenPage standalone />
  </>;
}

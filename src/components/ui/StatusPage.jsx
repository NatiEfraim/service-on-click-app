'use client';

import Link from 'next/link';
import { useId } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { APP_NAME } from '@/lib/config';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { Icon } from './Icon';
import { StatusIllustration, WORLD_SCENES } from './status/StatusIllustration';
import { FloatingStatusScene } from './status/FloatingStatusScene';
import OfflineStatusPage from './status/OfflineStatusPage';

// Status sheet (403 / 404 / 500): the selected "Tiny Worlds" design, with real context and recovery actions.
// facts: [{ label, value, tone? ('bad'|'warn') }]; rows without a value are dropped, never filled in.
// standalone: outside the app frame, with only the logo above the sheet.
export function StatusPage({ code, statusCode = 500, title, lead, facts = [], actions, note, role, standalone = false }) {
  const titleId = useId();
  const scene = WORLD_SCENES[statusCode];
  const rows = facts.filter((fact) => fact && fact.value != null && fact.value !== '');
  const sheet = (
    <section className="status-sheet" role={role} aria-labelledby={titleId} data-status={statusCode}>
      <header className="status-sheet-brand"><img src="/icons/srvonclick-loading.svg" width="27" height="27" alt="" />{APP_NAME}<span>כאן כדי לעזור.</span></header>
      <div className="status-chapter"><span dir="ltr">TINY WORLDS / {statusCode}</span><span><i />{scene.tag}</span></div>
      <div className="status-layout">
      <div className="status-txt">
        <span className="status-eyebrow"><i />{scene.eyebrow}</span>
        {code ? <span className="status-code">{code}</span> : null}
        <h1 id={titleId}>{title || scene.title}</h1>
        {lead ? <p className="status-lead">{lead}</p> : null}
        {rows.length ? (
          <ul className="status-facts">
            {rows.map((fact) => (
              <li key={fact.label}>
                <span>{fact.label}</span>
                <b>
                  {fact.tone ? <i className={`status-dot ${fact.tone}`} aria-hidden="true" /> : null}
                  {fact.value}
                </b>
              </li>
            ))}
          </ul>
        ) : null}
        {actions ? <div className="status-actions">{actions}</div> : null}
        {note ? <p className="status-note">{note}</p> : null}
      </div>
      <StatusIllustration key={statusCode} code={statusCode} />
      </div>
      <footer className="status-sheet-foot"><span>שירות בקליק. גם ברגעים הקטנים.</span><span dir="ltr">{statusCode} · TINY WORLDS</span></footer>
    </section>
  );
  if (!standalone) return <div className="status-wrap in-frame">{sheet}</div>;
  return (
    <main className="status-wrap">
      <div className="status-brand">
        <img src="/icons/srvonclick-loading.svg" width="34" height="34" alt="" aria-hidden="true" />
        {APP_NAME}
      </div>
      {sheet}
    </main>
  );
}

export function HomeLink({ primary = true, children = 'חזרה למסך הראשי' }) {
  return (
    <Link className={primary ? 'btn primary' : 'btn'} href="/">
      <Icon name="home" />{children}<Icon name="left" />
    </Link>
  );
}

// Back one step in history; with nothing to go back to (a fresh tab), go home.
export function BackButton() {
  const router = useRouter();
  return (
    <Button
      icon="right"
      onClick={() => {
        if (typeof window !== 'undefined' && window.history.length > 1) router.back();
        else router.push('/');
      }}
    >
      חזרה לדף הקודם
    </Button>
  );
}

// 403. Role and unit rows appear only when the session knows them (a manager inside the frame);
// a requester whose /me was denied has neither, so they see the screen and whom to contact.
export function ForbiddenPage({ lead, roleLabel, unitLabel, standalone = false }) {
  // a fixed title, never the blocked screen's name
  useDocumentTitle(`אין גישה · ${APP_NAME}`);
  return (
    <FloatingStatusScene
      standalone={standalone}
      lead={lead}
      roleLabel={roleLabel}
      unitLabel={unitLabel}
      actions={
        <>
          <HomeLink />
          <BackButton />
        </>
      }
    />
  );
}

export function NotFoundPage({ standalone = true }) {
  const pathname = usePathname();
  return (
    <FloatingStatusScene
      standalone={standalone}
      statusCode={404}
      lead="ייתכן שהקישור ישן, שהעמוד הוסר או שנפלה טעות בהקלדה."
      address={pathname}
      actions={
        <>
          <HomeLink />
          <BackButton />
        </>
      }
    />
  );
}

// 500 / no connection. onRetry re-runs what failed (error boundary reset, or the startup queries' refetch).
export function ServerErrorPage({ connection = true, title, lead = 'לא הצלחנו להציג את המסך כרגע. אפשר לנסות שוב בעוד רגע, או לחזור למסך הראשי.', facts = [], onRetry, onSignOut }) {
  return (
    <OfflineStatusPage
      connection={connection}
      title={title}
      lead={lead}
      facts={facts}
      actions={
        <>
          {onRetry ? (
            <Button variant="primary" icon="sync" onClick={onRetry}>
              נסו שוב עכשיו
            </Button>
          ) : null}
          <HomeLink primary={!onRetry}>למסך הראשי</HomeLink>
          {onSignOut ? (
            <Button icon="logout" onClick={() => void onSignOut()}>
              התנתקות
            </Button>
          ) : null}
        </>
      }
      note="אם התקלה נמשכת יותר מכמה דקות, פנו למנהל המערכת."
    />
  );
}

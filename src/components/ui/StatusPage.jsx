'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { APP_NAME } from '@/lib/config';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { Icon } from './Icon';
import { FloatingStatusScene } from './status/FloatingStatusScene';
import OfflineStatusPage from './status/OfflineStatusPage';

function HomeLink({ primary = true, children = 'חזרה למסך הראשי' }) {
  return (
    <Link className={primary ? 'btn primary' : 'btn'} href="/">
      <Icon name="home" />{children}<Icon name="left" />
    </Link>
  );
}

function BackButton() {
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

export function ForbiddenPage({ lead, roleLabel, unitLabel, standalone = false }) {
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

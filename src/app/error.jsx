'use client';

import { ServerErrorPage } from '@/components/ui/StatusPage';
import { connectionFacts, isConnectionError } from '@/lib/statusFacts';

export default function GlobalError({ error, retry, reset }) {
  const connection = isConnectionError(error);
  return (
    <ServerErrorPage
      connection={connection}
      title={connection ? undefined : 'משהו השתבש בהצגת המסך'}
      lead={connection ? undefined : 'אירעה שגיאה בלתי צפויה. אפשר לנסות שוב, או לחזור למסך הראשי.'}
      facts={connection ? connectionFacts(error) : []}
      onRetry={retry ?? reset}
    />
  );
}

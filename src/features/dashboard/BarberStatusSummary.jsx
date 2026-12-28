'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { Loading, ErrorNotice } from '@/components/ui/Feedback';
import { Stat } from '@/components/ui/Stat';
import { insightsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { statusTone } from '@/lib/labels';
import { useSession } from '@/providers/SessionProvider';
import { barberStatusTiles } from './barber-dashboard';

export function BarberStatusSummary() {
  const router = useRouter();
  const { catalog } = useSession();
  const query = useQuery({ queryKey: keys.statistics, queryFn: ({ signal }) => insightsApi.statistics(signal) });
  return (
    <Card spaced title="תורי מספרה לפי סטטוס" hint="כל התורים · לחיצה על סטטוס מציגה את התורים שבו">
      {query.isPending ? <Loading rows={2} /> : query.isError ? <ErrorNotice error={query.error} onRetry={() => void query.refetch()} /> : (
        <div className="barber-status-stats">
          {barberStatusTiles(query.data, catalog).map(({ id, label, count }, index) => {
            const tone = statusTone(id);
            return <Stat key={id} index={index} icon={tone === 'bad' ? 'x' : id === 11 ? 'check' : 'inbox'} color={tone === 'bad' ? 'var(--bad)' : tone === 'acc' ? 'var(--accent-teal)' : 'var(--accent)'} label={label} value={count} onClick={() => router.push(`/requests?view=all&types=5&statuses=${id}`)} />;
          })}
        </div>
      )}
    </Card>
  );
}

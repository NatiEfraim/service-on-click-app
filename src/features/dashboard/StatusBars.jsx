'use client';

import { EmptyState } from '@/components/ui/Feedback';
import { useSession } from '@/providers/SessionProvider';
import { statusItems } from './statistics';

export function StatusBars({ counts, onStatus, empty = 'אין קריאות פתוחות' }) {
  const { catalog } = useSession();
  const rows = statusItems(counts, catalog);
  const widest = Math.max(1, ...rows.map((row) => row.count));

  if (rows.length === 0) return <EmptyState title={empty} />;

  return (
    <div style={{ padding: '8px 0' }}>
      {rows.map((row) => {
        const amount = `${row.count} ${row.count === 1 ? 'קריאה' : 'קריאות'}`;
        return (
          <div className="hbar" key={row.id}>
            <button type="button" className="lab" onClick={() => onStatus(row.id)}>
              {row.label}
            </button>
            <span className="amount">
              <span className="track" style={{ '--share': Math.max(0.04, row.count / widest) }}>
                <button type="button" style={{ flex: 1, background: row.color }} aria-label={`${row.label}: ${amount}`} onClick={() => onStatus(row.id)} />
              </span>
              <span><b>{row.count}</b> {row.count === 1 ? 'קריאה' : 'קריאות'}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

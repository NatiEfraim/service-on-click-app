'use client';

import { useQuery } from '@tanstack/react-query';
import { Card, CardBody } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState, ErrorNotice, Loading } from '@/components/ui/Feedback';
import { insightsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { fmtHours } from '@/lib/format';
import { useUnitSelection } from '@/lib/useUnitSelection';
import { ALL_WINDOW_DAYS, BOTTLENECK_ROWS } from './constants';

export function BottlenecksPanel({ types, days }) {
  const { scoped } = useUnitSelection();
  const params = { types, days };
  const query = useQuery(scoped({ queryKey: keys.bottlenecks(params), queryFn: ({ signal, units }) => insightsApi.bottlenecks({ ...params, units }, signal), staleTime: 60_000 }));

  if (query.isPending) {
    return (
      <Card spaced title="עומס על בעלי תפקידים">
        <CardBody>
          <Loading rows={3} />
        </CardBody>
      </Card>
    );
  }
  if (query.isError) {
    return (
      <Card spaced>
        <CardBody>
          <ErrorNotice error={query.error} title="לא ניתן לטעון את העומס על בעלי התפקידים." onRetry={() => void query.refetch()} />
        </CardBody>
      </Card>
    );
  }

  const pools = [...query.data.pools].sort((a, b) => b.per_holder - a.per_holder).slice(0, BOTTLENECK_ROWS);
  const handlers = [...query.data.handlers].sort((a, b) => b.transitions - a.transitions).slice(0, BOTTLENECK_ROWS);
  const widest = Math.max(1, ...pools.map((pool) => pool.per_holder));

  return (
    <div className={`grid g-2 mt units-swap${query.isPlaceholderData ? ' is-stale' : ''}`}>
      <Card title="עומס על בעלי תפקידים" hint="קריאות פתוחות לכל בעל תפקיד בשלב">
        {pools.length ? (
          <DataTable
            rows={pools}
            rowKey={(pool) => `${pool.booking_type_id}-${pool.stage}`}
            columns={[
              { id: 'type', header: 'תחום', cell: (pool) => <b>{pool.label}</b> },
              {
                id: 'stage',
                header: 'שלב / תפקיד',
                cellClassName: 'small',
                cell: (pool) => (
                  <>
                    {pool.stage_label}
                    <div className="muted">{pool.role}</div>
                  </>
                ),
              },
              { id: 'open', header: 'פתוחות', className: 'num', cell: (pool) => pool.open },
              { id: 'holders', header: 'בעלי תפקיד', className: 'num', cell: (pool) => pool.holders || <span className="bad-t">אין</span> },
              {
                id: 'per',
                header: 'לכל בעל תפקיד',
                cell: (pool) => (
                  <>
                    <div className="mbar" style={{ minWidth: 90 }}>
                      <span className={`fill${pool.holders === 0 ? ' over' : ''}`} style={{ width: `${Math.max(4, (pool.per_holder / widest) * 100)}%` }} />
                    </div>
                    <span className="small muted">{pool.holders ? pool.per_holder : pool.open} לאדם</span>
                  </>
                ),
              },
            ]}
          />
        ) : (
          <EmptyState animate title="אין קריאות פתוחות" />
        )}
      </Card>

      <Card title="מי טיפל בקריאות" hint={query.data.window_days >= ALL_WINDOW_DAYS ? 'כל התקופה' : `${query.data.window_days} הימים האחרונים`}>
        {handlers.length ? (
          <DataTable
            rows={handlers}
            rowKey={(handler) => handler.name}
            columns={[
              { id: 'name', header: 'שם', cell: (handler) => <b>{handler.name}</b> },
              { id: 'transitions', header: 'מעברי סטטוס', className: 'num', cell: (handler) => handler.transitions },
              { id: 'median', header: 'זמן חציוני', className: 'num', cell: (handler) => fmtHours(handler.median_hours) },
            ]}
          />
        ) : (
          <EmptyState animate title="אין נתוני טיפול בחלון הזמן" />
        )}
        <div className="card-foot">{query.data.definitions}</div>
      </Card>
    </div>
  );
}

'use client';

import { Card, CardBody } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chips';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/Feedback';
import { fmtHours, fmtLongHours } from '@/lib/format';
import { DEFAULT_TARGET_HOURS, rangesOf, rangeText } from '@/lib/targets';
import { STAGE_SHORT, WAIT_LABEL } from '@/lib/labels';
import { BottlenecksPanel } from './BottlenecksPanel';
import { SEVERITY } from './constants';

const targetLines = (targets) => rangesOf(targets).filter((range) => range.domain).map((range) => `${fmtLongHours(range.domain.target_hours)} ${rangeText(range)}`);

export function FullAnalysis({ data, ordered, pct, goIds }) {
  const targets = targetLines(data.booking_type_ids.length === 1 ? data.targets : []);
  return (
    <>
      <Card spaced title="זמני טיפול ותוצאות" hint={`${data.rates.closed} נסגרו בחלון`}>
        <CardBody>
          <dl className="kv" style={{ marginBottom: 14 }}>
            <dt>חציון</dt>
            <dd>
              <b>{fmtLongHours(data.handling.median_hours)}</b>
            </dd>
            <dt>ממוצע</dt>
            <dd>{fmtLongHours(data.handling.avg_hours)}</dd>
            <dt>90% מהקריאות</dt>
            <dd>תוך {fmtLongHours(data.handling.p90_hours)}</dd>
            <dt>יעד התחום</dt>
            <dd>{targets.length ? targets.join(' · ') : data.targets.length ? 'לפי היעדים שהוגדרו' : `${fmtLongHours(DEFAULT_TARGET_HOURS)} (ברירת מחדל)`}</dd>
          </dl>
          {data.rates.closed ? (
            (
              [
                ['הסתיימו', data.rates.completed_pct, 'var(--ok)'],
                ['נדחו', data.rates.rejected_pct, 'var(--bad)'],
                ['בוטלו ע"י המבקש', data.rates.canceled_by_user_pct, 'var(--warn)'],
                ['בוטלו ע"י מאשר', data.rates.canceled_by_approver_pct, 'var(--hold)'],
              ]
            ).map(([label, value, color]) => (
              <div key={label} style={{ display: 'grid', gridTemplateColumns: '120px 1fr 48px', gap: 10, alignItems: 'center', padding: '5px 0' }}>
                <span>{label}</span>
                <span className="mbar" style={{ minWidth: 0 }}>
                  <span className="fill" style={{ width: `${value}%`, background: color }} />
                </span>
                <b className="num">{value}%</b>
              </div>
            ))
          ) : (
            <div className="muted">אין קריאות שנסגרו בחלון</div>
          )}
        </CardBody>
      </Card>

      <Card spaced title="צווארי בקבוק: זמן בכל שלב" hint={'הפס מציג את החציון; "חורגות" = קריאות שממתינות בשלב ועברו את יעד הטיפול'}>
        <DataTable
          rows={ordered}
          rowKey={(stage) => stage.stage}
          rowProps={(stage) => ({ className: stage.open_count ? 'clk' : '', onClick: () => stage.open_count && goIds(stage.open_booking_ids) })}
          emptyRow={<EmptyState title="אין נתונים בחלון" />}
          columns={[
            { id: 'stage', header: 'שלב', cell: (stage) => <b>{STAGE_SHORT[stage.stage]}</b> },
            { id: 'wait', header: 'סוג המתנה', cellClassName: 'small muted', cell: (stage) => WAIT_LABEL[stage.wait_kind] ?? '' },
            { id: 'open', header: 'ממתינות', className: 'num', cell: (stage) => <b>{stage.open_count}</b> },
            { id: 'breached', header: 'חורגות', className: 'num', cell: (stage) => (stage.breached_open ? <b style={{ color: 'var(--bad)' }}>{stage.breached_open}</b> : (stage.breached_open ?? '—')) },
            {
              id: 'bar',
              header: 'חציון בשלב',
              cell: (stage) => (
                <div className="mbar">
                  <span className="fill" style={{ width: pct(stage.median_hours) }} />
                </div>
              ),
            },
            { id: 'median', header: 'חציון', className: 'num', cell: (stage) => fmtHours(stage.median_hours) },
            { id: 'p90', header: '90% עד', className: 'num', cell: (stage) => fmtHours(stage.p90_hours) },
            { id: 'oldest', header: 'הוותיקה', className: 'num', cell: (stage) => fmtHours(stage.oldest_open_hours) },
            { id: 'share', header: 'חלק מהזמן', className: 'num', cell: (stage) => (stage.share_of_lead_time == null ? '—' : `${Math.round(stage.share_of_lead_time * 100)}%`) },
            { id: 'severity', header: 'מצב', cell: (stage) => <Chip tone={SEVERITY[stage.severity].tone}>{SEVERITY[stage.severity].label}</Chip> },
          ]}
        />
        <div className="card-foot">{data.definitions}</div>
      </Card>

      <BottlenecksPanel types={data.booking_type_ids} days={data.window_days} />
    </>
  );
}

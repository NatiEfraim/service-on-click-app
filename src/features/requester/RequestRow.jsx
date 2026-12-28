'use client';

import { DomainBadge } from '@/components/booking/DomainBadge';
import { StatusChip } from '@/components/ui/Chips';
import { isCancellationRequest, isHoldStatus } from '@/lib/booking-workflow';
import { fmtDateTime } from '@/lib/format';
import { domainColor, STAGE_SHORT } from '@/lib/labels';
import { DEFAULT_WARN_RATIO, targetHoursOr } from '@/lib/targets';
import { Celebration } from './Celebration';
import { daysSince, isRejectedRequest, requestRoute } from './requesterData';

const RISING = ['', '✦', '', '✧'];
function UpdateMark({ negative = false }) {
  return (
    <span className={`rq-new${negative ? ' bad' : ''}`} data-tip={negative ? 'הקריאה נדחתה או בוטלה מאז שצפית בה' : 'יש עדכון בקריאה מאז שצפית בה'} aria-hidden="true">
      עדכון חדש
      <span className="fx">
        {RISING.map((glyph, index) => <i key={index} className={glyph ? 'spark' : 'bub'}>{glyph}</i>)}
      </span>
    </span>
  );
}

function MiniSteps({ route }) {
  const { stations, here, mode } = route;
  const current = { here: 'h', hold: 'hold', branch: 'hold', stopped: 'stop', finished: 'fin' }[mode];
  return (
    <span className="mr" aria-hidden="true">
      {stations.map((station, index) => <i key={station.id} className={index < here ? 'd' : index === here ? current : ''} />)}
    </span>
  );
}

function AgeDays({ updatedAt, createdAt }) {
  const inStep = daysSince(updatedAt || createdAt);
  const total = daysSince(createdAt);
  const targetDays = targetHoursOr(null) / 24;
  const ratio = total === null ? null : Math.min(1, total / targetDays);
  const tone = ratio === null ? '' : ratio >= 1 ? 'over' : ratio >= DEFAULT_WARN_RATIO ? 'late' : ratio >= 0.5 ? 'near' : '';
  const days = (value) => (value === null ? '—' : `${value} ימ׳`);
  return (
    <span className={`age ${tone}`.trim()} data-tip="ימים בשלב הנוכחי וימים מאז שהקריאה נפתחה. הפס: הזמן הכולל מול יעד הטיפול">
      <span className="age-columns">
        <span className="age-cell">
          <span className="v">{days(inStep)}</span>
          <span className="cap">בשלב</span>
        </span>
        <span className="age-cell">
          <span className="small muted">{days(total)}</span>
          <span className="cap">סה״כ</span>
        </span>
      </span>
      {ratio !== null ? (
        <span className="bar">
          <span style={{ width: `${Math.max(4, ratio * 100)}%` }} />
        </span>
      ) : null}
    </span>
  );
}

export function RequestRow({ row, img, changed, selected, celebrating, arriving = false, onArrived, onOpen, onCelebrated }) {
  const route = requestRoute(row.statusId, row.bookingTypeId, row.parkedStatusId);
  const closed = route.stage === 'closed';
  return (
    <button
      type="button"
      className={`rq-row rq-ticket${changed ? ' changed' : ''}${selected ? ' selected' : ''}${arriving ? ' arriving' : ''}`}
      onAnimationEnd={arriving ? (event) => event.target === event.currentTarget && event.animationName === 'rq-arrive-glow' && onArrived?.() : undefined}
      style={{ '--dc': domainColor(row.bookingTypeId) }}
      aria-current={selected ? 'true' : undefined}
      onClick={onOpen}
      aria-label={`פרטי קריאה ${row.serial}, ${row.typeName}, ${row.statusName}${changed ? ', עודכנה מאז הביקור האחרון' : ''}`}
    >
      <DomainBadge bookingTypeId={row.bookingTypeId} src={img || undefined} />
      <span className="rq-ticket-main">
        <span className="t1">
          {row.typeName} <span className="serial">{row.serial}</span>
          {isHoldStatus(row.statusId, row.bookingTypeId) || isCancellationRequest(row.statusId) ? <StatusChip statusId={row.statusId} label={row.statusName} /> : null}
        </span>
        <span className="t2">
          <span>נפתחה בתאריך {fmtDateTime(row.createdAt)}</span>
          <span>·</span>
          <MiniSteps route={route} />
          <span>{closed ? row.statusName : route.stations.some((station) => station.id === 'handler') ? route.stations[route.here]?.label : STAGE_SHORT[route.stage]}</span>
        </span>
      </span>
      <span className="rq-ticket-side">
        {changed ? <UpdateMark negative={route.mode === 'stopped'} /> : null}
        {closed ? <StatusChip statusId={row.statusId} label={row.statusName} /> : <AgeDays updatedAt={row.updatedAt} createdAt={row.createdAt} />}
      </span>
      {celebrating ? <Celebration key={celebrating} variant="row" rejected={isRejectedRequest(row.statusId)} onDone={onCelebrated} /> : null}
    </button>
  );
}

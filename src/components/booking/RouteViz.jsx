import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import { usePresence } from '@/components/ui/usePresence';
import { bookingRoute, EXTERNAL_PARTY_STATUS, THIRD_PARTY } from '@/features/bookings/route';

import { bookingsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { fmtDateTime, fmtHours } from '@/lib/format';
import { DEFAULT_WARN_RATIO, targetHoursOr } from '@/lib/targets';
import { SLOW_STAGE_HOURS, stageTimes } from '@/features/bookings/stageTimes';

export function withTimes(stations, here) {
  return stations.map((station, index) => (index !== here && station.at ? { ...station, sub: fmtDateTime(station.at) } : station));
}

const BRANCH_EXIT_MS = 340;

export function Rail({ booking, catalog, history }) {
  const { stations, here, mode, branch } = bookingRoute(booking, catalog, history);

  const status = mode === 'hold' || mode === 'stopped' || mode === 'branch' ? booking.status_label
    : mode === 'finished' ? 'הושלמה' : fmtHours(booking.stage_age_hours);

  return (
    <ApprovalTrack stations={withTimes(stations, here)} here={here} mode={mode} branch={branch} label={booking.stage_label}>
      <span className="sub">{status}</span>
    </ApprovalTrack>
  );
}

export function ApprovalTrack(props) {
  const frozen = useRef(null);
  if (props.branch) frozen.current = props;
  const { closing } = usePresence(Boolean(props.branch), BRANCH_EXIT_MS);
  const { stations, here, mode, label, branch = null, children } = closing && frozen.current ? frozen.current : props;
  const stepWidth = 100 / stations.length;

  return (
    <div className="rail" dir="rtl" role="img" aria-label={`מסלול הקריאה: ${label}`}>
      <div className={`rail-track ${mode}`} data-branch-closing={closing || undefined} style={{
        '--rail-min-width': `${stations.length * 86}px`,
        '--rail-start': `${stepWidth / 2}%`,
        '--rail-progress': `${here * stepWidth}%`,
        '--branch-at': `${stepWidth / 2 + (here + (here < stations.length - 1 ? 0.5 : -0.5)) * stepWidth}%`,
      }}>
        <span className="rail-progress" aria-hidden="true" />
        <span className="rail-marker" aria-hidden="true" />
        {stations.map((station, index) => {
          const state = index < here || (branch && index === here) ? 'done' : index === here ? mode : '';
          const extra = station.id === THIRD_PARTY ? ' third-party' : '';
          return (
            <div key={station.id} className={`station ${state}${extra}`.trim()}>
              <span className="dot" />
              <span className="name">{station.label}</span>
              {index !== here && station.sub ? <span className="sub">{station.sub}</span> : null}
              {index === here && !branch ? children : null}
            </div>
          );
        })}
        {branch ? (
          <div className="rail-branch">
            <span className="rail-branch-line" aria-hidden="true" />
            <span className="rail-branch-node" aria-hidden="true" />
            <span className="rail-branch-name">
              {branch.label}
              {children}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function MiniRoute({ booking, catalog }) {
  const atExternal = Number(booking.status_id) === EXTERNAL_PARTY_STATUS && Boolean(booking.uuid) && (booking.parked_status_id == null || [1, 14].includes(Number(booking.parked_status_id)));
  const detail = useQuery({
    queryKey: keys.bookingDetail(booking.uuid),
    queryFn: ({ signal }) => bookingsApi.get(booking.uuid, signal),
    enabled: atExternal,
    staleTime: 60_000,
    retry: false,
  });
  const known = atExternal && detail.data ? { ...booking, vice_approver: detail.data.vice_approver } : booking;
  const { stations, here, mode } = bookingRoute(known, catalog, atExternal ? detail.data?.history : undefined);
  const waiting = atExternal && detail.isPending;
  const branch = mode === 'branch';
  const modeClass = { here: 'h', hold: 'hold', stopped: 'stop', finished: 'fin' }[mode];

  return (
    <span className={waiting ? 'mr waiting' : 'mr'} data-tip={mode === 'hold' || mode === 'branch' ? `${booking.stage_label} · ${booking.status_label}` : booking.stage_label}>
      {stations.map((station, index) => (
        <i key={station.id} className={`${index < here || (branch && index === here) ? 'd' : index === here ? modeClass : ''}${station.id === THIRD_PARTY ? ' third-party' : ''}`.trim() || undefined}>
          {branch && index === here && !waiting ? <b className="mr-branch" aria-hidden="true" /> : null}
        </i>
      ))}
    </span>
  );
}

export function AgeColumnsHeader() {
  return (
    <div className="age-columns-header">
      <span className="age-columns"><span style={{ gridColumn: '1 / -1', fontSize: 12 }}>בשעות</span><span>בשלב</span><span>סה״כ</span></span>
      <span className="sr">הזמנים מוצגים בשעות</span>
    </div>
  );
}
// About to miss the target (past the warning share of it, not over yet): how long is left, in hours or minutes
const soonLabel = (left) => (left >= 1 ? `חורגת בעוד ${Math.round(left)} ש׳` : `חורגת בעוד ${Math.max(1, Math.round(left * 60))} דק׳`);

export function AgeBar({ booking }) {
  if (booking.stage === 'closed') return <span className="muted small">סגורה</span>;

  const age = booking.total_age_hours ?? booking.stage_age_hours ?? 0;
  const target = targetHoursOr(booking.target_hours);
  const ratio = Math.min(1, age / target);
  const overdue = booking.overdue || (booking.target_hours == null && age > target);
  const tone = overdue ? 'over' : ratio >= DEFAULT_WARN_RATIO ? 'late' : ratio >= 0.5 ? 'near' : '';

  return (
    <div className={`age ${tone}`.trim()} data-tip={`שעות בשלב הנוכחי ושעות מאז שהקריאה נפתחה. הפס: הזמן הכולל מול יעד הטיפול (${target} ש׳${booking.target_hours == null ? ', ברירת מחדל' : ''})`}>
      <span className="age-columns" aria-label={`${Math.round(booking.stage_age_hours ?? 0)} שעות בשלב הנוכחי, ${booking.total_age_hours != null ? Math.round(booking.total_age_hours) : 'לא ידוע'} שעות בסך הכול`}>
        <span className="age-cell">
          <span className="v">{Math.round(booking.stage_age_hours ?? 0)} ש׳</span>
          <span className="cap">בשלב</span>
        </span>
        <span className="age-cell">
          <span className="small muted">{booking.total_age_hours != null ? `${Math.round(booking.total_age_hours)} ש׳` : '—'}</span>
          <span className="cap">סה״כ</span>
        </span>
      </span>
      {target && ratio !== null ? (
        <span className="bar">
          <span style={{ width: `${Math.max(4, ratio * 100)}%` }} />
        </span>
      ) : null}
      {tone === 'late' ? <span className="age-soon">{soonLabel(target - age)}</span> : null}
    </div>
  );
}

/**
 * The request's stages as one horizontal line, from its status history: who moved it into each stage, when, and how
 * long it stayed. A stage over the "usual" limit (stageTimes.js: SLOW_STAGE_HOURS) is marked red; the current stage
 * shows the time elapsed so far.
 */
export function StageTimeline({ history, closed = false }) {
  const now = useNow(!closed);
  const stages = stageTimes(history, { closed, now });
  if (stages.length < 2) return null;
  return (
    <ol className="stage-line" dir="rtl" aria-label={`שלבי הקריאה. שלב איטי: מעל ${fmtHours(SLOW_STAGE_HOURS)}`}>
      {stages.map((stage) => {
        const took = stage.hours == null ? 'סיום' : `${stage.current ? 'עד כה ' : ''}${fmtHours(stage.hours)}`;
        const slow = stage.slow ? ` · מעל ${fmtHours(SLOW_STAGE_HOURS)}` : '';
        return (
          <li
            key={stage.key}
            className={`stage-step${stage.slow ? ' slow' : ''}${stage.current ? ' current' : ''}`}
            data-tip={`${stage.label}${stage.actor ? ` · ${stage.actor}` : ''} · ${fmtDateTime(stage.at)} · ${took}${slow}`}
            aria-label={`${stage.label}, ${stage.actor || 'לא ידוע מי'}, ${fmtDateTime(stage.at)}, ${took}${stage.slow ? ', ארוך מהרגיל' : ''}${stage.current ? ', שלב נוכחי' : ''}`}
          >
            <span className="stage-dot" aria-hidden="true" />
            <span className="stage-name">{stage.label}</span>
            <span className="stage-meta">{stage.actor || '—'}</span>
            <span className="stage-meta">{fmtDateTime(stage.at)}</span>
            <span className="stage-took">{took}</span>
          </li>
        );
      })}
    </ol>
  );
}

const TICK_MS = 60_000;

/** The current time, refreshed once a minute while `running` (unmounts with the drawer). */
function useNow(running) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, [running]);
  return now;
}

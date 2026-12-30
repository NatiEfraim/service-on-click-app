import { useEffect, useState } from 'react';

import { usePresence } from '@/components/ui/usePresence';
import { bookingRoute } from '@/features/bookings/route';

import { fmtDateTime, fmtHours, hoursText, minutesText } from '@/lib/format';
import { targetOf, targetText } from '@/lib/targets';
import { SLOW_STAGE_HOURS, stageTimes } from '@/features/bookings/stageTimes';

export function withTimes(stations, here) {
  return stations.map((station, index) => (index !== here && station.at ? { ...station, sub: fmtDateTime(station.at) } : station));
}

const WAIT_EXIT_MS = 340;

export function Rail({ booking, catalog }) {
  const { stations, here, mode, waitsFor } = bookingRoute(booking, catalog);
  const status = mode === 'stopped' ? booking.status_label : mode === 'finished' ? 'הושלמה' : fmtHours(booking.stage_age_hours);

  return (
    <ApprovalTrack stations={withTimes(stations, here)} here={here} mode={mode} waitsFor={waitsFor} label={booking.stage_label}>
      <span className="sub">{status}</span>
    </ApprovalTrack>
  );
}

const twoLines = (label) => label.replaceAll(' / ', '\u00A0/\n');

export function ApprovalTrack(props) {
  const [frozen, setFrozen] = useState(null);
  if (props.waitsFor && frozen !== props) setFrozen(props);
  const { closing } = usePresence(Boolean(props.waitsFor), WAIT_EXIT_MS);
  const { stations, here, mode, label, waitsFor = null, children } = closing && frozen ? frozen : props;
  const stepWidth = 100 / stations.length;
  const passed = mode === 'stopped' ? stations.findLastIndex((station, index) => index < here && !station.skipped) : here;

  return (
    <div className="rail" dir="rtl" role="img" aria-label={`מסלול הקריאה: ${[label, waitsFor].filter(Boolean).join(', ')}`}>
      <div className={`rail-track ${mode}${waitsFor ? ' waits' : ''}`} data-wait-closing={closing || undefined} style={{
        '--rail-min-width': `${stations.length * 86}px`,
        '--rail-start': `${stepWidth / 2}%`,
        '--rail-here': `${here * stepWidth}%`,
        '--rail-passed': `${Math.max(0, passed) * stepWidth}%`,
      }}>
        <span className="rail-progress" aria-hidden="true" />
        <span className="rail-marker" aria-hidden="true" />
        {stations.map((station, index) => {
          const isHere = index === here;
          const state = isHere ? mode : index > here ? '' : station.skipped ? 'skipped' : 'done';
          return (
            <div key={station.id} className={`station ${state}`.trim()}>
              <span className="dot" />
              <span className="name">{twoLines(station.label)}</span>
              {!isHere && station.sub ? <span className="sub">{station.sub}</span> : null}
              {isHere && !waitsFor ? children : null}
              {isHere && waitsFor ? (
                <span className="rail-wait">
                  <span className="rail-wait-line" aria-hidden="true" />
                  <span className="rail-wait-name">{waitsFor}</span>
                  {children}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const MINI_DOT = { here: 'h', hold: 'hold', stopped: 'stop', finished: 'fin' };

export function MiniTrack({ route, tip }) {
  const { stations, here, mode } = route;
  return (
    <span className="mr" data-tip={tip} aria-hidden={tip ? undefined : true}>
      {stations.map((station, index) => (
        <i key={station.id} className={index === here ? MINI_DOT[mode] : index < here && !station.skipped ? 'd' : undefined} />
      ))}
    </span>
  );
}

export function MiniRoute({ booking, catalog }) {
  const route = bookingRoute(booking, catalog);
  return <MiniTrack route={route} tip={route.waitsFor ? `${booking.stage_label} · ${booking.status_label}` : booking.stage_label} />;
}

const soonLabel = (left) => `חורגת בעוד ${left >= 1 ? hoursText(Math.round(left)) : minutesText(Math.max(1, Math.round(left * 60)))}`;

export function AgeBar({ booking }) {
  if (booking.stage === 'closed') return <span className="muted small">סגורה</span>;

  const target = targetOf(booking);
  const used = target ? Math.min(1, target.elapsed_hours / target.target_hours) : 0;
  const tone = !target ? '' : target.overdue ? 'over' : used >= target.warn_ratio ? 'late' : used >= 0.5 ? 'near' : '';
  const inStage = hoursText(Math.round(booking.stage_age_hours ?? 0));
  const inAll = booking.total_age_hours == null ? null : hoursText(Math.round(booking.total_age_hours));

  return (
    <div className={`age ${tone}`.trim()} data-tip={`שעות בשלב הנוכחי ושעות מאז שהקריאה נפתחה. ${target ? `הפס: ${targetText(target)}` : 'לשלב הזה לא הוגדר יעד טיפול'}`}>
      <span className="age-columns" aria-label={`${inStage} בשלב הנוכחי, ${inAll ?? 'זמן לא ידוע'} בסך הכול`}>
        <span className="age-cell">
          <span className="v">{inStage}</span>
          <span className="cap">בשלב</span>
        </span>
        <span className="age-cell">
          <span className="small muted">{inAll ?? '—'}</span>
          <span className="cap">סה״כ</span>
        </span>
      </span>
      {target ? (
        <span className="bar">
          <span style={{ width: `${Math.max(4, used * 100)}%` }} />
        </span>
      ) : null}
      {tone === 'late' ? <span className="age-soon">{soonLabel(target.target_hours - target.elapsed_hours)}</span> : null}
    </div>
  );
}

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

function useNow(running) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return undefined;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, [running]);
  return now;
}

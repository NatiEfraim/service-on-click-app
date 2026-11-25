import { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';

import { usePresence } from '@/components/ui/usePresence';
import { bookingRoute, EXTERNAL_PARTY_STATUS, THIRD_PARTY } from '@/features/bookings/route';

import { bookingsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { fmtDateTime, fmtHours } from '@/lib/format';
import { DEFAULT_WARN_RATIO, targetHoursOr } from '@/lib/targets';

/** The stations a booking passed, each with the time it reached it (a route type's `progress[]`): a small line under its name. */
export function withTimes(stations, here) {
  return stations.map((station, index) => (index !== here && station.at ? { ...station, sub: fmtDateTime(station.at) } : station));
}

/** How long the external party's branch takes to fade out once it is done (matches .rail-branch[data-closing]). */
const BRANCH_EXIT_MS = 340;

/** The full approval route with the booking's position. */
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

/**
 * The route as a line of stations with the booking's place on it. `branch` (an external party, mode 'branch'): the line
 * splits under the station that sent the request out, down to the external party, where the request waits.
 */
export function ApprovalTrack(props) {
  // once the external party is done, the split closes first (the route held as it was), then the line moves on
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
        // the split leaves the line in the gap after the sending station (before it when that is the last), clear of its name
        '--branch-at': `${stepWidth / 2 + (here + (here < stations.length - 1 ? 0.5 : -0.5)) * stepWidth}%`,
      }}>
        <span className="rail-progress" aria-hidden="true" />
        <span className="rail-marker" aria-hidden="true" />
        {stations.map((station, index) => {
          // on a split the sending station is passed (the request left it for the branch)
          const state = index < here || (branch && index === here) ? 'done' : index === here ? mode : '';
          // the third party's station opens into the route (it exists only while the third party has the request)
          const extra = station.id === THIRD_PARTY ? ' third-party' : '';
          return (
            <div key={station.id} className={`station ${state}${extra}`.trim()}>
              <span className="dot" />
              <span className="name">{station.label}</span>
              {/* a passed station may say when it was reached (route types); the current one carries the caller's line */}
              {index !== here && station.sub ? <span className="sub">{station.sub}</span> : null}
              {index === here && !branch ? children : null}
            </div>
          );
        })}
        {branch ? (
          // the split: a dashed line down from the sending station to the external party, where the request waits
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

/** The route as a row of dots, for lists. */
export function MiniRoute({ booking, catalog }) {
  // a list row has no history: for a request at an external party its details (the drawer's own query, shared) tell
  // who sent it out, so the split sits where the full route puts it; until they come the dots stay faint
  // the server sends where it was parked from (parked_status_id) on the row itself; its details are read only when that
  // is not enough: no park (older requests), or a park in the control officer turn, which the מש"ק תחום may have sent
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
          {/* the external party: a dot dropped under the gap after the station that sent the request out, as on the full route */}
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
/** Age against the handling target: green under half of it, yellow from half, red in the last fifth and over it. */
export function AgeBar({ booking }) {
  if (booking.stage === 'closed') return <span className="muted small">סגורה</span>;

  const age = booking.total_age_hours ?? booking.stage_age_hours ?? 0;
  // a domain with no target of its own is measured against the default (48h)
  const target = targetHoursOr(booking.target_hours);
  const ratio = Math.min(1, age / target);
  const overdue = booking.overdue || (booking.target_hours == null && age > target);
  // green while under half the target, yellow from half, red from 80% (the last fifth before the target) and over it
  const tone = overdue ? 'over' : ratio >= DEFAULT_WARN_RATIO ? 'late' : ratio >= 0.5 ? 'near' : '';

  return (
    <div className={`age ${tone}`.trim()} data-tip={`שעות בשלב הנוכחי ושעות מאז שהקריאה נפתחה. הפס: הזמן הכולל מול יעד הטיפול (${target} ש׳${booking.target_hours == null ? ', ברירת מחדל' : ''})`}>
      <span className="age-columns" aria-label={`${Math.round(booking.stage_age_hours ?? 0)} שעות בשלב הנוכחי, ${booking.total_age_hours != null ? Math.round(booking.total_age_hours) : 'לא ידוע'} שעות בסך הכול`}>
        {/* each number says what it is under it, so the row reads without the column heading */}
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
    </div>
  );
}

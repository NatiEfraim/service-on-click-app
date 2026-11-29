'use client';

import { DomainBadge } from '@/components/booking/DomainBadge';
import { Icon } from '@/components/ui/Icon';
import { domainColor } from '@/lib/labels';

/** What a row says about itself while the run goes on and after it. */
const STATE_LABEL = { waiting: 'ממתינה', sending: 'נשלחת…', ok: 'עודכנה', fail: 'לא עודכנה' };

/**
 * The side list of a bulk decision: the picked bookings, one row each (picture, requester, serial, type). A click picks
 * the row whose own comment the dialog shows beside the list (`selected`, `onSelect(serial)`); a row with a comment of
 * its own (`comments`, serial -> text) says so, and one whose own comment is invalid (`problems`) is marked. During and
 * after the run (`states`, serial -> { state: waiting | sending | ok | fail }) each row shows where it is.
 */
export function BulkTargetList({ bookings, selected, onSelect, comments = {}, problems = {}, states }) {
  return (
    <div className="bulk-side">
      <div className="bulk-side-head">
        <b>{bookings.length === 1 ? 'קריאה אחת' : `${bookings.length} קריאות`}</b>
        {states ? null : <span className="small muted">בחרו קריאה להערה משלה</span>}
      </div>
      <ul className="bulk-side-list" aria-label="הקריאות שנבחרו">
        {bookings.map((booking) => {
          const serial = booking.serial_number;
          const state = states ? states[serial]?.state ?? 'waiting' : null;
          const own = Boolean(comments[serial]?.trim());
          return (
            <li key={serial}>
              <button
                type="button"
                className={`bulk-req${serial === selected ? ' on' : ''}${problems[serial] ? ' invalid' : ''}${state ? ` is-${state}` : ''}`}
                aria-pressed={serial === selected}
                style={{ '--dc': domainColor(booking.booking_type_id) }}
                onClick={() => onSelect(serial)}
              >
                <DomainBadge bookingTypeId={booking.booking_type_id} size="sm" />
                <span className="bulk-req-who">
                  <b>{booking.owner_name || booking.owner_personal_id || '—'}</b>
                  <span className="small muted">
                    {serial}, {booking.booking_type_label}
                  </span>
                </span>
                {state ? (
                  <span className={`bulk-state is-${state}`}>
                    {state === 'ok' ? <Icon name="check" /> : state === 'fail' ? <Icon name="x" /> : <span className="bulk-dot" aria-hidden />}
                    {STATE_LABEL[state]}
                  </span>
                ) : own ? (
                  <span className="bulk-own-mark">הערה משלה</span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

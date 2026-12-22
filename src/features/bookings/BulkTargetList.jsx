'use client';

import { DomainBadge } from '@/components/booking/DomainBadge';
import { Icon } from '@/components/ui/Icon';
import { domainColor } from '@/lib/labels';
import { ownerLabel } from '@/lib/booking-owner';

const STATE_LABEL = { waiting: 'ממתינה', sending: 'נשלחת…', ok: 'עודכנה', fail: 'לא עודכנה' };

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
                  <b>{ownerLabel(booking) || '—'}</b>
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

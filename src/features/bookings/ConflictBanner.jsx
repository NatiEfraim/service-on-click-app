'use client';

import { ConflictBadge } from '@/components/booking/ConflictBadge';
import { Button } from '@/components/ui/Button';
import { StatusChip } from '@/components/ui/Chips';
import { Icon } from '@/components/ui/Icon';

/** One side in the banner's comparison: where, and the status there. */
function Side({ icon, where, statusId, label, bookingTypeId }) {
  return (
    <span className="conflict-banner-side">
      <span className="conflict-banner-where">
        <Icon name={icon} />
        {where}
      </span>
      <StatusChip statusId={statusId} label={label} bookingTypeId={bookingTypeId} />
    </span>
  );
}

/** A sync conflict waits on the booking: the site's and the app's status side by side, and (for who may) the way to settle it. */
export function ConflictBanner({ booking, onResolve }) {
  return (
    <section className="conflict-banner" role="alert">
      <ConflictBadge />

      <div className="conflict-banner-text">
        <h3>נדרשת הכרעה</h3>
        <p>הסטטוס שונה במקביל באתר ובאפליקציה. עד להכרעה לא ניתן לבצע פעולות נוספות בקריאה.</p>
        <div className="conflict-banner-compare">
          <Side icon="monitor" where="באתר" statusId={booking.status_id} label={booking.status_label} bookingTypeId={booking.booking_type_id} />
          <span className="conflict-banner-swap" aria-hidden="true">
            <Icon name="sync" />
          </span>
          <Side
            icon="phone"
            where="באפליקציה"
            statusId={booking.sync.ext_status_id}
            label={booking.sync.ext_status_label ?? 'לא ידוע'}
            bookingTypeId={booking.booking_type_id}
          />
        </div>
      </div>

      {onResolve ? (
        <Button variant="primary" className="conflict-banner-action" onClick={onResolve}>
          להכרעה
        </Button>
      ) : null}
    </section>
  );
}

'use client';

import { Icon } from '@/components/ui/Icon';
import { useBookingDrawer } from '@/features/bookings/useBookingDrawer';
import { ENTITY_LABEL } from './labels';
import { useTargetPerson } from './useTargetPerson';

export function AuditTarget({ row, onPeek }) {
  const person = useTargetPerson(row);
  const drawer = useBookingDrawer();
  if (row.booking_serial) {
    return (
      <span className="audit-booking">
        <span className="audit-booking-serial">קריאה {row.booking_serial}</span>
        <button
          type="button"
          className="audit-peek-btn"
          aria-label={`פרטי קריאה ${row.booking_serial}`}
          data-tip="פרטי הקריאה"
          onClick={(event) => {
            event.stopPropagation();
            onPeek?.(row.id);
            drawer.open(row.booking_uuid ?? row.booking_serial);
          }}
        >
          <Icon name="eye" />
        </button>
      </span>
    );
  }
  if (person) return person.name ?? (person.loading ? 'טוען...' : `משתמש ${person.personalNumber}`);
  return row.entity_id ? `${ENTITY_LABEL[row.entity_type] ?? row.entity_type} ${row.entity_id}` : (ENTITY_LABEL[row.entity_type] ?? row.entity_type);
}

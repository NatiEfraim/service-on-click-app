'use client';

import { Icon } from '@/components/ui/Icon';
import { useBookingDrawer } from '@/features/bookings/useBookingDrawer';
import { useSession } from '@/providers/SessionProvider';
import { ENTITY_LABEL } from './labels';
import { useTargetPerson } from './useTargetPerson';

const NAMED_BY_DOMAIN = ['booking_type', 'sla_target'];

export function AuditTarget({ row, onPeek }) {
  const { catalog } = useSession();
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
  const domain = NAMED_BY_DOMAIN.includes(row.entity_type) ? catalog.booking_types.find((type) => type.id === Number(row.entity_id)) : null;
  const unit = row.entity_type === 'unit' ? catalog.units.find((one) => one.id === Number(row.entity_id)) : null;
  return [ENTITY_LABEL[row.entity_type] ?? row.entity_type, domain?.display_name ?? unit?.name ?? row.entity_id].filter(Boolean).join(' ');
}

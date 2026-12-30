'use client';

import { Card, CardBody } from '@/components/ui/Card';
import { useSession } from '@/providers/SessionProvider';
import { TargetList } from './TargetList';

export function TargetsCard({ targets, bookingTypeIds, onEdit }) {
  const { typeName } = useSession();
  const shown = bookingTypeIds.filter((id) => targets.some((row) => row.booking_type_id === id));
  if (!shown.length) return null;
  return (
    <Card spaced title="יעדי הטיפול" hint="תוך כמה זמן קריאה צריכה להגיע מתחנה לתחנה">
      <CardBody>
        {shown.map((id) => (
          <section key={id} className="target-domain">
            {bookingTypeIds.length > 1 ? <h3>{typeName(id)}</h3> : null}
            <TargetList targets={targets.filter((row) => row.booking_type_id === id)} onEdit={onEdit} />
          </section>
        ))}
      </CardBody>
    </Card>
  );
}

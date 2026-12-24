'use client';

import { PendingTag } from '@/components/booking/CategoryGroup';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chips';
import { grantChip } from './permissions';
import { unitGrants } from './unitRoles';

/** Roles given for the user's own unit alone, before it became theirs: shown apart from the own-unit cards, removed as one. */
export function SeparateRoles({ placement, removing, disabled, typeName, onToggle }) {
  return (
    <section className={`ppl-separate${removing ? ' removing' : ''}`} aria-label="תפקידים שניתנו בנפרד ביחידה זו">
      <div className="ppl-separate-text">
        <b>תפקידים שניתנו בנפרד ביחידה זו</b>
        <PendingTag show={removing} />
        <p>
          ניתנו לפני שהיחידה הפכה ליחידה של המשתמש, ואינם חלק מהתפקידים שבטבלה.
          {placement.department_name ? ` מוגבלים למחלקה ${placement.department_name}.` : null}
        </p>
        <div className="ppl-separate-roles">
          {unitGrants(placement.roles).map((grant) => {
            const chip = grantChip(grant, typeName);
            return (
              <Chip key={grant.role} tone="acc" title={chip.title}>
                {chip.label}
              </Chip>
            );
          })}
        </div>
      </div>
      <Button size="sm" variant={removing ? 'default' : 'danger'} disabled={disabled} onClick={onToggle}>
        {removing ? 'ביטול ההסרה' : 'הסרת התפקידים הנפרדים'}
      </Button>
    </section>
  );
}

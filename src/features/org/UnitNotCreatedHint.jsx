'use client';

import { Button } from '@/components/ui/Button';
import { createUnitHref, UNIT_NOT_CREATED } from './vaticanSync';

export const UNIT_NOT_CREATED_ROLES = 'היחידה עוד לא נוצרה במערכת, אי אפשר לשבץ בה תפקידים.';

/** The hint under a greyed unit that was not created yet, with the way to create it. `onCreate(href, event)` navigates. */
export function UnitNotCreatedHint({ vaticanId, onCreate, text = UNIT_NOT_CREATED }) {
  return (
    <>
      <span>{text}</span>
      {vaticanId ? (
        <Button size="sm" variant="primary" icon="plus" onClick={(event) => onCreate(createUnitHref(vaticanId), event)}>ליצירת היחידה</Button>
      ) : null}
    </>
  );
}

'use client';

import { useState } from 'react';
import { DomainToggleCards } from '@/components/booking/DomainToggleCards';
import { FormDialog } from '@/components/ui/FormDialog';
import { useDomainFocus } from '@/lib/useDomainFocus';
import { useSession } from '@/providers/SessionProvider';

const WORDS = { on: 'מוצג', off: 'מוסתר', allOn: 'הצגת כל', allOff: 'הסתרת כל', some: 'תחומים מוצגים', none: 'תחומים, אף אחד לא מוצג' };

// Pick which of the commander's own domains the lists and the domain pickers show. All on = no filter.
export function DomainFocusDialog({ onClose }) {
  const { catalog } = useSession();
  const focus = useDomainFocus();
  const rows = catalog.booking_types.filter((type) => focus.allowed.includes(type.id));
  const start = focus.ids ?? focus.allowed;
  const [shown, setShown] = useState(() => new Set(start));
  const dirty = shown.size !== start.length || start.some((id) => !shown.has(id));

  const setMany = (ids, on) =>
    setShown((current) => {
      const next = new Set(current);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });

  return (
    <FormDialog
      title="סינון תחומים"
      onClose={onClose}
      dirty={dirty}
      wide
      submitLabel="החלה"
      submitDisabled={shown.size === 0}
      onSubmit={() => {
        focus.save([...shown]);
        onClose();
      }}
    >
      <p className="small muted" style={{ margin: 0 }}>
        הרשימות ובוחרי התחום יציגו רק את התחומים המסומנים. זה סינון תצוגה בלבד בדפדפן הזה: ההרשאות לא משתנות, והמונים והדשבורדים
        ממשיכים לכלול את כל התחומים.
      </p>
      <DomainToggleCards rows={rows} isOn={(row) => shown.has(row.id)} savedOn={(row) => start.includes(row.id)} onSet={setMany} words={WORDS} />
      {shown.size === 0 ? <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>יש להשאיר לפחות תחום אחד מוצג.</p> : null}
    </FormDialog>
  );
}

// The strip under the top bar while a focus is on: what is shown, a way to change it and a way out.
export function DomainFocusBanner({ onEdit }) {
  const { typeName } = useSession();
  const focus = useDomainFocus();
  if (!focus.ids) return null;
  const names = focus.ids.map((id) => typeName(id));
  return (
    <div className="focus-banner" role="status">
      <span>
        <b>תצוגה מסוננת:</b> {names.length <= 4 ? names.join(', ') : `${names.slice(0, 3).join(', ')} ועוד ${names.length - 3}`}
      </span>
      <button type="button" onClick={onEdit}>
        שינוי
      </button>
      <button type="button" onClick={focus.clear}>
        הצגת הכל
      </button>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { DomainToggleCards } from '@/components/booking/DomainToggleCards';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { FormDialog } from '@/components/ui/FormDialog';
import { endViewAs, startViewAs, viewAsChoices, viewAsRoleLabel, viewAsStart } from '@/lib/viewAs';
import { useSession } from '@/providers/SessionProvider';

const WORDS = { on: 'נכלל', off: 'לא נכלל', allOn: 'בחירת כל', allOff: 'ביטול כל', some: 'תחומים נבחרו', none: 'תחומים, אף אחד לא נבחר' };

export const viewAsOptions = (me) => me.view_as_options ?? [];

export function ViewAsDialog({ onClose }) {
  const { me, catalog, typeName } = useSession();
  const choices = viewAsChoices(viewAsOptions(me), catalog, typeName);
  const current = me.view_as ?? null;
  const [key, setKey] = useState(() => viewAsStart(choices, current).key);
  const choice = choices.find((one) => one.key === key) ?? choices[0];
  const [chosen, setChosen] = useState(() => new Set(viewAsStart(choices, current).types));
  const rows = catalog.booking_types.filter((type) => choice?.types.includes(type.id));

  function pickChoice(next) {
    setKey(next);
    setChosen(new Set(choices.find((one) => one.key === next)?.types ?? []));
  }

  const setMany = (ids, on) =>
    setChosen((now) => {
      const next = new Set(now);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });

  return (
    <FormDialog
      title="תצוגה כ…"
      onClose={onClose}
      wide
      submitLabel="מעבר לתצוגה"
      submitDisabled={!choice || chosen.size === 0}
      onSubmit={() => startViewAs(choice.role, [...chosen])}
    >
      <p className="small muted" style={{ margin: 0 }}>
        האתר ייטען מחדש ויציג בדיוק מה שבעל התפקיד רואה בתחומים שנבחרו: רשימות, מונים, דשבורדים ומסכים. במצב הזה אי אפשר לשמור או
        לשנות דבר. החזרה לתצוגה שלך נמצאת תמיד בפס שבראש המסך.
      </p>
      <Field label="תפקיד">
        <Select value={choice?.key ?? ''} onChange={(event) => pickChoice(event.target.value)} options={choices.map((one) => ({ value: one.key, label: one.label }))} disabled={choices.length < 2} />
      </Field>
      <DomainToggleCards key={choice?.key} rows={rows} isOn={(row) => chosen.has(row.id)} savedOn={(row) => chosen.has(row.id)} onSet={setMany} words={WORDS} />
      {chosen.size === 0 ? <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>יש לבחור לפחות תחום אחד.</p> : null}
    </FormDialog>
  );
}

export function ViewAsBanner({ onEdit }) {
  const { me, catalog, typeName } = useSession();
  const view = me.view_as;
  if (!view) return null;
  const names = view.types.map((id) => typeName(id));
  return (
    <div className="focus-banner view-as-banner" role="status">
      <span>
        <b>תצוגה כ{viewAsRoleLabel(view, catalog)}</b> · {names.length <= 4 ? names.join(', ') : `${names.slice(0, 3).join(', ')} ועוד ${names.length - 3}`} · צפייה בלבד, שמירה חסומה
      </span>
      {viewAsOptions(me).length ? (
        <button type="button" onClick={onEdit}>
          שינוי
        </button>
      ) : null}
      <button type="button" onClick={() => endViewAs()}>
        חזרה לתצוגה שלי
      </button>
    </div>
  );
}

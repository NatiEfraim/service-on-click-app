'use client';
// VIEW-AS DISABLED for production (2026-12-07): commented out, not deleted. To bring it back, uncomment every "VIEW-AS DISABLED" block.
// Nothing imports this file while it is off.


// import { useState } from 'react';
// import { DomainToggleCards } from '@/components/booking/DomainToggleCards';
// import { Field } from '@/components/ui/Field';
// import { Select } from '@/components/ui/Select';
// import { FormDialog } from '@/components/ui/FormDialog';
// import { endViewAs, startViewAs } from '@/lib/viewAs';
// import { useSession } from '@/providers/SessionProvider';

// const WORDS = { on: 'נכלל', off: 'לא נכלל', allOn: 'בחירת כל', allOff: 'ביטול כל', some: 'תחומים נבחרו', none: 'תחומים, אף אחד לא נבחר' };

// // Which roles this person may look through, from their real permissions (the server sends it on /me)
// export const viewAsOptions = (me) => me.view_as_options ?? [];

// // Pick a role under this commander and the domains to see it on. The site then reloads as that role would see it.
// export function ViewAsDialog({ onClose }) {
//   const { me, catalog } = useSession();
//   const options = viewAsOptions(me);
//   const current = me.view_as ?? null;
//   const [role, setRole] = useState(() => current?.role ?? options[0]?.role);
//   const option = options.find((one) => one.role === role) ?? options[0];
//   const [chosen, setChosen] = useState(() => new Set(current?.role === option?.role ? current.types : option?.types ?? []));
//   const rows = catalog.booking_types.filter((type) => option?.types.includes(type.id));

//   function pickRole(next) {
//     setRole(next);
//     // a new role starts with all of its domains
//     setChosen(new Set(options.find((one) => one.role === next)?.types ?? []));
//   }

//   const setMany = (ids, on) =>
//     setChosen((now) => {
//       const next = new Set(now);
//       ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
//       return next;
//     });

//   return (
//     <FormDialog
//       title="תצוגה כ…"
//       onClose={onClose}
//       wide
//       submitLabel="מעבר לתצוגה"
//       submitDisabled={!option || chosen.size === 0}
//       onSubmit={() => startViewAs(option.role, [...chosen])}
//     >
//       <p className="small muted" style={{ margin: 0 }}>
//         האתר ייטען מחדש ויציג בדיוק מה שבעל התפקיד רואה בתחומים שנבחרו: רשימות, מונים, דשבורדים ומסכים. במצב הזה אי אפשר לשמור או
//         לשנות דבר. החזרה לתצוגה שלך נמצאת תמיד בפס שבראש המסך.
//       </p>
//       {/* a list, not a switcher: a super admin may be offered a dozen roles */}
//       <Field label="תפקיד">
//         <Select value={option?.role ?? ''} onChange={(event) => pickRole(event.target.value)} options={options.map((one) => ({ value: one.role, label: one.label }))} disabled={options.length < 2} />
//       </Field>
//       <DomainToggleCards key={option?.role} rows={rows} isOn={(row) => chosen.has(row.id)} savedOn={(row) => chosen.has(row.id)} onSet={setMany} words={WORDS} />
//       {chosen.size === 0 ? <p className="small" style={{ margin: 0, color: 'var(--bad)' }}>יש לבחור לפחות תחום אחד.</p> : null}
//     </FormDialog>
//   );
// }

// // The strip under the top bar while a view is on: who is being looked at, a way to change it and the way back.
// export function ViewAsBanner({ onEdit }) {
//   const { me, typeName } = useSession();
//   const view = me.view_as;
//   if (!view) return null;
//   const names = view.types.map((id) => typeName(id));
//   return (
//     <div className="focus-banner view-as-banner" role="status">
//       <span>
//         <b>תצוגה כ{view.role_label}</b> · {names.length <= 4 ? names.join(', ') : `${names.slice(0, 3).join(', ')} ועוד ${names.length - 3}`} · צפייה בלבד, שמירה חסומה
//       </span>
//       {viewAsOptions(me).length ? (
//         <button type="button" onClick={onEdit}>
//           שינוי
//         </button>
//       ) : null}
//       <button type="button" onClick={() => endViewAs()}>
//         חזרה לתצוגה שלי
//       </button>
//     </div>
//   );
// }

export {};

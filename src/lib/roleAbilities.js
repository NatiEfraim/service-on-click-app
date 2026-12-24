import { ROLE_NAME } from '@/lib/labels';
import { ICT_GATED_TYPES, ICT_ROUTE_TYPES, routeRoleLabel } from '@/lib/routeTypes';
import { parsePermission, roleRank } from '@/lib/userRoles';

const CLEARANCE_TYPE = 14;
const BARBER_TYPE = 5;

const COMMANDER = {
  text: 'לראות את כל הקריאות בתחומים, לטפל בהן בכל שלב ולהפיק דוחות.',
  // roles are assigned in the commander's own unit alone (BookingAdminManagementService)
  ownText: 'לראות את כל הקריאות בתחומים, לטפל בהן בכל שלב, להפיק דוחות ולשבץ משתמשים לתפקידים.',
};
const CONTROL_OFFICER = { text: 'לבדוק ראשון קריאות חדשות ולהעביר אותן לגורם המטפל, עם אישור או דחייה.' };
const NO_ACTIONS = { text: 'התפקיד אינו מאפשר כרגע פעולות על קריאות.' };
const REQUESTER = { text: 'לפתוח קריאות ולעקוב אחרי הטיפול בהן.' };

/**
 * What each role lets its holder do, as the API enforces it: who acts at which stage is Domain/Workflow (Workflow and
 * Routes/*), who sees what is Support/AccessScope. A role whose work differs by booking type has a `variant`.
 */
export const ROLE_ABILITIES = {
  super_admin: { text: 'לראות את כל הקריאות בכל היחידות ובכל התחומים, לטפל בהן בכל שלב, לנהל משתמשים והרשאות, לשנות הגדרות, להפיק דוחות, לצפות בהיסטוריית השינויים ולנהל את הסנכרון עם האפליקציה.' },
  admin: COMMANDER,
  admin_ict: COMMANDER,
  admin_infosec: COMMANDER,
  approver: { text: 'לראות את כל הקריאות בתחומים, לאשר או לדחות אותן סופית ולסגור אותן בסיום.' },
  'approver:barber': { text: 'לראות את כל התורים לתספורת, ולאשר או לדחות אותם.' },
  vice_approver: { text: 'לבדוק קריאות שממתינות לטיפול ולהעביר אותן למפקד התחום להחלטה סופית, עם אישור או דחייה.' },
  'vice_approver:desk': { text: 'לראות את כל הקריאות בתחומים, לקחת קריאות לטיפול ולסגור אותן בסיום.' },
  transportation_control_officer: CONTROL_OFFICER,
  out_unit_food_control_officer: CONTROL_OFFICER,
  in_unit_food_control_officer: NO_ACTIONS,
  infosec_officer: { text: 'לראות את כל הקריאות בתחומים, לאשר או לדחות אותן ולסגור אותן בסיום.' },
  'infosec_officer:clearance': { text: 'להקצות מתחקר, ללוות את הבקשה עד קבלת ההכשר ולדחות בקשות.' },
  'infosec_officer:gate': { text: 'לאשר או לדחות בקשות שדורשות אישור ביטחון מידע, לפני שהן עוברות למוקד התקשוב.' },
  ict_handler: NO_ACTIONS,
  interview_coordinator: { text: 'לקחת בקשות לטיפול, לקבוע את התחקיר ולהעביר את הבקשה להכשר אחרי שבוצע.' },
  department_security_officer: REQUESTER,
  user: REQUESTER,
};

function variantOf(role, typeId) {
  if (role === 'approver' && typeId === BARBER_TYPE) return 'approver:barber';
  if (role === 'vice_approver' && ICT_ROUTE_TYPES.includes(typeId)) return 'vice_approver:desk';
  if (role === 'infosec_officer' && typeId === CLEARANCE_TYPE) return 'infosec_officer:clearance';
  if (role === 'infosec_officer' && ICT_GATED_TYPES.includes(typeId)) return 'infosec_officer:gate';
  return role;
}

/** The held roles, highest first, split where the same role does different work: [{ key, label, text, typeIds }]. */
export function heldAbilities(permissions, { ownUnit = false } = {}) {
  const held = new Map();
  for (const name of permissions ?? []) {
    const { role, typeId } = parsePermission(name) ?? {};
    // opening requests is listed from the requester's catalog: the permission alone does not say the unit offers the type
    if (!role || role === 'user' || !ROLE_NAME[role]) continue;
    const variant = variantOf(role, typeId);
    const ability = ROLE_ABILITIES[variant];
    const label = variant === 'vice_approver:desk' ? routeRoleLabel(role, typeId) : ROLE_NAME[role];
    const text = (ownUnit && ability.ownText) || ability.text;
    const key = `${label}|${text}`;
    const entry = held.get(key) ?? { key, label, text, rank: roleRank(role), typeIds: [] };
    if (!entry.typeIds.includes(typeId)) entry.typeIds.push(typeId);
    held.set(key, entry);
  }
  return [...held.values()]
    .sort((a, b) => a.rank - b.rank)
    .map(({ key, label, text, typeIds }) => ({ key, label, text, typeIds: typeIds.sort((a, b) => a - b) }));
}

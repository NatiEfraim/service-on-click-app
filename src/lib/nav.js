import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { ICT_GATED_TYPES } from '@/lib/routeTypes';
import { isTopicType } from '@/lib/topicTypes';

export const ORG_LABEL = SHOW_DEPARTMENTS ? 'יחידות ומחלקות' : 'יחידות';

/** The roles the server gives an action to (ict_handler and in_unit_food_control_officer have none). */
export const ACTS = /^(?:admin|admin_ict|admin_infosec|approver|vice_approver|transportation_control_officer|out_unit_food_control_officer|infosec_officer|interview_coordinator)_(\d+)$/;
export const COMMANDS = /^(?:admin|admin_ict|admin_infosec)_\d+$/;

/** The permissions held in any unit; during view-as only those of the viewed role. */
const anywhere = (me) => (me.view_as ? me.permissions : (me.all_permissions ?? me.permissions)) ?? [];

/** Holds a role that acts on requests, in any unit. For one request use canActOn. */
export function canAct(me) {
  return Boolean(me.is_super_admin) || anywhere(me).some((permission) => ACTS.test(permission));
}

/**
 * Holds a role that acts on this booking's type in the booking's own unit; a role held elsewhere does not count.
 * null: it cannot be told. A role limited to a department covers a booking without one only when its opener is of that
 * department (the API's UnitGrant::covers), and the payload does not say which one the opener's is.
 */
export function canActOn(me, booking) {
  if (me.is_super_admin) return true;
  const unitId = Number(booking.unit_id);
  const acts = (permissions) => (permissions ?? []).some((permission) => Number(ACTS.exec(permission)?.[1]) === Number(booking.booking_type_id));
  if (me.user.unit_id != null && Number(me.user.unit_id) === unitId && acts(me.permissions)) return true;
  const there = me.view_as ? [] : (me.unit_roles ?? []).filter((entry) => Number(entry.unit_id) === unitId && acts(entry.permissions));
  if (there.some((entry) => entry.department_id == null || (booking.department_id != null && Number(entry.department_id) === Number(booking.department_id)))) return true;
  return there.length && booking.department_id == null ? null : false;
}

export function isCommander(me) {
  return Boolean(me.is_admin || me.is_ict_admin || me.is_infosec_admin);
}

export function hasOwnQueue(me) {
  return canAct(me) || Boolean(me.is_handler_only);
}

export function can(me, capability) {
  return me.capabilities[capability] === true;
}

function ownsRoutes(me) {
  return (me.route_owner_booking_types ?? []).length > 0;
}

export function commandedTypeIds(me) {
  const ids = (me.permissions ?? []).map((permission) => /^(?:admin|approver)_(\d+)$/.exec(permission)).filter(Boolean).map((match) => Number(match[1]));
  const officer = (me.permissions ?? [])
    .map((permission) => /^infosec_officer_(\d+)$/.exec(permission))
    .filter(Boolean)
    .map((match) => Number(match[1]))
    .filter((id) => !ICT_GATED_TYPES.includes(id));
  return [...new Set([...(me.commanded_booking_types ?? []).map(Number), ...ids.filter((id) => !isTopicType(id)), ...officer])];
}

/** The types a person may report on: those they command or finally approve, in any unit (the API's AccessScope::allReportBookingTypeIds). */
export function reportTypeIds(me) {
  const ids = (me.all_permissions ?? me.permissions ?? []).map((permission) => /^(?:admin|admin_ict|admin_infosec|approver)_(\d+)$/.exec(permission)).filter(Boolean).map((match) => Number(match[1]));
  return [...new Set([...(me.commanded_booking_types ?? []).map(Number), ...ids])];
}

export function viceApprovedCampTypeIds(me) {
  const ids = (me.permissions ?? []).map((permission) => /^vice_approver_(\d+)$/.exec(permission)).filter(Boolean).map((match) => Number(match[1]));
  return [...new Set(ids.filter((id) => !isTopicType(id)))];
}

/** The types whose settings these permissions open in the unit they are held in. */
export function settingsTypesOf(permissions) {
  const commanded = permissions.filter((permission) => COMMANDS.test(permission)).map((permission) => Number(permission.split('_').at(-1)));
  const there = { permissions, commanded_booking_types: commanded };
  return [...new Set([...commandedTypeIds(there), ...viceApprovedCampTypeIds(there)])];
}

/** The roles given in each unit that open its settings: a role limited to a department opens none. */
export const wholeUnitRoles = (me) => (me.view_as ? [] : (me.unit_roles ?? []).filter((entry) => entry.department_id == null));

export function canOpenDomains(me) {
  return Boolean(me.is_super_admin) || ownsRoutes(me) || commandedTypeIds(me).length > 0 || viceApprovedCampTypeIds(me).length > 0
    || wholeUnitRoles(me).some((entry) => settingsTypesOf(entry.permissions ?? []).length > 0);
}

export function buildNav(me) {
  const handlerOnly = me.is_handler_only;
  const entries = [{ kind: 'link', id: 'start', href: '/', label: 'דף הבית' }];

  if (can(me, 'dashboard.view')) {
    entries.push({ kind: 'link', id: 'home', href: '/overview', label: 'מסך ראשי', also: ['/dashboard'] });
  }

  entries.push({ kind: 'link', id: 'requests', href: requestsHref(me), also: ['/requests', '/queue'], label: 'קריאות', ...(canAct(me) || handlerOnly ? { counter: 'queue' } : {}) });

  if (can(me, 'reports.view')) {
    entries.push({ kind: 'link', id: 'reports', href: '/reports', label: 'דו"חות' });
  }

  const items = [];
  if (canOpenDomains(me)) items.push({ id: 'domains', href: '/manage/domains', label: 'תחומי שירות', description: me.is_super_admin ? 'מסלולי אישור, הגדרות, טופס ויעד טיפול' : 'ההגדרות והטופס של התחומים שבאחריותך', also: ['/manage/settings'] });
  if (!handlerOnly) {
    if (can(me, 'users.manage')) items.push({ id: 'users', href: '/manage/users', label: 'משתמשים והרשאות', description: 'שיבוץ תפקידים ומחלקות' });
    if (can(me, 'config.global')) items.push({ id: 'org', href: '/manage/org', label: ORG_LABEL, description: 'שמות פנימיים ומיפוי לאותיות' });
    if (can(me, 'config.global')) items.push({ id: 'ranks', href: '/manage/ranks', label: 'דרגות', description: 'הדרגות מ-Vatican והמזהה שלהן באפליקציה' });
    if (me.is_super_admin) items.push({ id: 'hatch', href: '/manage/hatch', label: 'צוהר דיגיטלי', description: 'ייצוא וייבוא ידני מול האפליקציה' });
    if (me.is_super_admin) items.push({ id: 'vatican-sync', href: '/manage/vatican-sync', label: 'משיכה מ-Vatican', description: 'הרצה ידנית של משיכת היחידות, הדרגות והמשתמשים' });
  }
  if (items.length === 1) {
    const [only] = items;
    entries.push({ kind: 'link', id: only.id, href: only.href, label: only.label, also: only.also });
  } else if (items.length > 1) entries.push({ kind: 'group', id: 'manage', label: 'ניהול', items });

  if (can(me, 'audit.view')) {
    entries.push({ kind: 'link', id: 'audit', href: '/audit', label: 'היסטוריית שינויים' });
  }
  if (can(me, 'sync.view')) {
    entries.push({ kind: 'link', id: 'sync', href: '/sync', label: 'סנכרון עם האפליקציה' });
  }

  // not a screen: opens the tutorials picker (features/tutorials)
  entries.push({ kind: 'action', id: 'tutorials', label: 'מדריכים' });

  return entries;
}

export function homeKind(me) {
  if (!can(me, 'dashboard.view')) return 'requests';
  return me.dashboard_booking_types.length > 1 ? 'tiles' : 'dashboard';
}

export function isActivePath(pathname, href, also = []) {
  const candidates = [href, ...also];
  return candidates.map((candidate) => candidate.split('?')[0]).some((candidate) => (candidate === '/' ? pathname === '/' : pathname === candidate || pathname.startsWith(`${candidate}/`)));
}

export function requestsHref(me) {
  const commands = isCommander(me) || anywhere(me).some((permission) => COMMANDS.test(permission));
  return me.is_handler_only || (!commands && !me.is_super_admin && canAct(me))
    ? '/requests?view=mine&sort=stage_age_hours&dir=desc'
    : '/requests?view=open';
}

export function isRequesterPath(pathname) {
  return pathname === '/' || pathname === '';
}

export const PROFILE_PATH = '/profile';

export const isProfilePath = (pathname) => pathname === PROFILE_PATH;

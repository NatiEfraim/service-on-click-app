import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { ICT_GATED_TYPES } from '@/lib/routeTypes';
import { isTopicType } from '@/lib/topicTypes';

export const ORG_LABEL = SHOW_DEPARTMENTS ? 'יחידות ומחלקות' : 'יחידות';

/** Every permission of the person: their own unit's and those they hold in other units (all_permissions, 2026-12-20). */
export function allPermissions(me) {
  return me.all_permissions ?? me.permissions ?? [];
}

export function canAct(me) {
  return me.is_super_admin || allPermissions(me).some((permission) => /^(admin|admin_ict|admin_infosec|approver|vice_approver|transportation_control_officer|out_unit_food_control_officer|in_unit_food_control_officer|infosec_officer|ict_handler|interview_coordinator)_\d+$/.test(permission));
}

/** The units the person holds roles in besides their own: [{ unit_id, unit_name, department_id, department_name, permissions }]. */
export function otherUnitsOf(me) {
  return me.unit_roles ?? [];
}

export function isCommander(me) {
  return Boolean(me.is_admin || me.is_ict_admin || me.is_infosec_admin);
}

/** Who has a "waiting for me" list: the requests screen's mine tab and the palette's quick action. */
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

/** The camp types a person is vice approver of: they open those types' settings too (2026-12-22). */
export function viceApprovedCampTypeIds(me) {
  const ids = (me.permissions ?? []).map((permission) => /^vice_approver_(\d+)$/.exec(permission)).filter(Boolean).map((match) => Number(match[1]));
  return [...new Set(ids.filter((id) => !isTopicType(id)))];
}

export function canOpenDomains(me) {
  return Boolean(me.is_super_admin) || ownsRoutes(me) || commandedTypeIds(me).length > 0 || viceApprovedCampTypeIds(me).length > 0;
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

  // a vice approver counts as a handler, yet opens the settings of their camp types: the domains link alone, then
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
  return me.is_handler_only || (!isCommander(me) && !me.is_super_admin && canAct(me))
    ? '/requests?view=mine&sort=stage_age_hours&dir=desc'
    : '/requests?view=open';
}

// Paths a requester-only user (no management role) may open: the requester home, whose views live in ?rq=.
export function isRequesterPath(pathname) {
  return pathname === '/' || pathname === '';
}

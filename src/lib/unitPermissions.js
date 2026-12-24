import { ICT_GATED_TYPES } from '@/lib/routeTypes';
import { ACTS, COMMANDS, commandedTypeIds, isCommander, settingsTypesOf, viceApprovedCampTypeIds, wholeUnitRoles } from '@/lib/nav';

const otherRoles = (me) => (me.view_as ? [] : (me.unit_roles ?? []));
const typeOf = (permission) => Number(/_(\d+)$/.exec(permission)?.[1]);

/** The permissions held in the given units (null: in every unit). */
export function permissionsIn(me, units) {
  const within = (id) => !units || units.includes(id);
  return [...new Set([
    ...(within(me.user.unit_id) ? (me.permissions ?? []) : []),
    ...otherRoles(me).filter((entry) => within(entry.unit_id)).flatMap((entry) => entry.permissions ?? []),
  ])];
}

/** The types a person holds a role for in the given units, or null when that limits nothing (every unit, or a super admin). */
export const typesIn = (me, units) => (!units || me.is_super_admin ? null : [...new Set(permissionsIn(me, units).map(typeOf))]);

const MANAGES = /^(?:admin|admin_ict|admin_infosec|approver)_\d+$/;
const managesAsOfficer = (permission) => permission.startsWith('infosec_officer_') && !ICT_GATED_TYPES.includes(typeOf(permission));

/** Which dashboard a person gets for the units on view: a commander's, a handler's, or (neither) an approver's. */
export function dashboardRole(me, units) {
  const permissions = permissionsIn(me, units);
  const others = otherRoles(me).filter((entry) => !units || units.includes(entry.unit_id)).flatMap((entry) => entry.permissions ?? []);
  const ownShown = !units || units.includes(me.user.unit_id);
  const manager = Boolean(me.is_super_admin) || (ownShown && isCommander(me)) || others.some((permission) => COMMANDS.test(permission));
  const handler = units
    ? permissions.some((permission) => ACTS.test(permission)) && !permissions.some((permission) => MANAGES.test(permission) || managesAsOfficer(permission))
    : Boolean(me.is_handler_only);
  return { permissions, manager, handler: !manager && handler };
}

/**
 * The types whose settings a person may open in one unit (the API's AccessScope::canManageSettings). A role limited to
 * a department opens none. What may be changed there is told by the can_* flags of the settings themselves.
 */
export function settingsTypeIds(me, unitId) {
  const given = settingsTypesOf(wholeUnitRoles(me).filter((entry) => entry.unit_id === unitId).flatMap((entry) => entry.permissions ?? []));
  if (unitId !== me.user.unit_id) return given;
  // the route types come for every unit together: one that is owned only elsewhere is not the own unit's
  const elsewhere = otherRoles(me).filter((entry) => entry.unit_id !== unitId).flatMap((entry) => entry.permissions ?? []).map(typeOf);
  const here = (id) => !elsewhere.includes(id) || (me.permissions ?? []).some((permission) => typeOf(permission) === id);
  return [...new Set([...(me.route_owner_booking_types ?? []).map(Number).filter(here), ...commandedTypeIds(me), ...viceApprovedCampTypeIds(me), ...given])];
}

/** The permissions that count for one unit's settings. */
export const settingsPermissions = (me, unitId) => [
  ...(unitId === me.user.unit_id ? (me.permissions ?? []) : []),
  ...wholeUnitRoles(me).filter((entry) => entry.unit_id === unitId).flatMap((entry) => entry.permissions ?? []),
];

/** Whether a set of permissions covers a type's form: its commander, or its infosec officer. */
const coversForm = (permissions, bookingTypeId) => permissions.some((permission) => typeOf(permission) === bookingTypeId && (COMMANDS.test(permission) || permission.startsWith('infosec_officer_')));

/** Whether a person may change a type's field names and choices in one unit (the API's AccessScope::canEditForm). */
export const administersForm = (me, unitId, bookingTypeId) => Boolean(me.is_super_admin) || coversForm(settingsPermissions(me, unitId), bookingTypeId);

/** The form's files are one for every unit: a role held in another unit does not reach them. */
export const editsSharedFiles = (me, bookingTypeId) => Boolean(me.is_super_admin) || coversForm(me.permissions ?? [], bookingTypeId);

/** The units other than their own a person commands types in, as camp, ICT or infosec commander. */
export const commandedUnitIds = (me) => otherRoles(me).filter((entry) => entry.unit_id !== me.user.unit_id && (entry.permissions ?? []).some((permission) => COMMANDS.test(permission))).map((entry) => entry.unit_id);

/**
 * Whether a person may give roles in a unit other than the one a user belongs to: a super admin, or a commander of another
 * unit, for the people of their own unit. The people of the other unit get theirs in it, as the roles of their own unit.
 */
export const givesRolesElsewhere = (me, userUnitId) => Boolean(me.is_super_admin) || (userUnitId === me.user.unit_id && commandedUnitIds(me).length > 0);

/** The units whose settings a person may open, out of `units` ([{ id }]). */
export const settingsUnits = (me, units) => (me.is_super_admin ? units : units.filter((unit) => settingsTypeIds(me, unit.id).length > 0));

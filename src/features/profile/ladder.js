import { ROLE_NAME } from '@/lib/labels';
import { ICT_ROUTE_TYPES, routeRoleLabel } from '@/lib/routeTypes';
import { parsePermission } from '@/lib/userRoles';

const CONTROL_OFFICER = { name: ROLE_NAME.transportation_control_officer, roles: ['transportation_control_officer', 'out_unit_food_control_officer'] };
/** The only domains with a control officer step: transportation and food outside the unit. */
const CONTROL_OFFICER_TYPES = [8, 10];

const USER = { name: ROLE_NAME.user, roles: [] };
const step = (role) => ({ name: ROLE_NAME[role], roles: [role] });

/** The chain of each system, lowest step first (the API's SuperiorsService::STEPS). */
export const CHAINS = [
  { id: 'camp', label: 'מפקדת מחנה', steps: [USER, CONTROL_OFFICER, step('vice_approver'), step('approver'), step('admin')] },
  { id: 'ict', label: 'תקשוב', steps: [USER, { name: routeRoleLabel('vice_approver', ICT_ROUTE_TYPES[0]), roles: ['vice_approver'] }, step('admin_ict')] },
  { id: 'infosec', label: 'ביטחון מידע', steps: [USER, step('interview_coordinator'), step('infosec_officer'), step('admin_infosec')] },
];

/** A handler of an ICT domain stands in the ICT chain; every other role belongs to one chain by its name. */
const inChain = (chain, { role, typeId }) => chain.steps.some(({ roles }) => roles.includes(role))
  && (role !== 'vice_approver' || (chain.id === 'ict') === ICT_ROUTE_TYPES.includes(typeId));

/** The super admin stands above every chain: one ladder, with their own step on top of the longest chain. */
export const SUPER_ADMIN_LADDERS = [{
  id: 'super_admin',
  label: ROLE_NAME.super_admin,
  steps: [...CHAINS[0].steps.map(({ name }) => ({ name, state: 'done' })), { name: ROLE_NAME.super_admin, state: 'here' }],
}];

/**
 * The chains the permissions stand in: [{ id, label, steps: [{ name, state }] }]. state: 'here' (the highest step held),
 * 'also' (a lower one held in other domains), 'done' (below the highest), 'todo' (above it).
 */
export function laddersOf(permissions) {
  const held = (permissions ?? []).map(parsePermission).filter(Boolean);
  return CHAINS.flatMap((chain) => {
    const mine = held.filter((permission) => inChain(chain, permission));
    if (!mine.length) return [];
    const steps = chain.steps.filter((one) => one !== CONTROL_OFFICER || mine.some(({ typeId }) => CONTROL_OFFICER_TYPES.includes(typeId)));
    const holds = steps.map(({ roles }) => mine.some(({ role }) => roles.includes(role)));
    const top = holds.lastIndexOf(true);
    const stateOf = (index) => {
      if (index === top) return 'here';
      if (index > top) return 'todo';
      return holds[index] ? 'also' : 'done';
    };
    return [{ id: chain.id, label: chain.label, steps: steps.map(({ name }, index) => ({ name, state: stateOf(index) })) }];
  });
}

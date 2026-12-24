import { toApiError } from '@/lib/api/client';
import { peopleApi } from '@/lib/api/endpoints';

export const SAVED_MESSAGE = 'ההרשאות עודכנו ונרשמו בהיסטוריית השינויים.';

export class SaveFailure extends Error {
  constructor(apiError, saved) {
    super(apiError.message);
    this.apiError = apiError;
    this.saved = saved;
  }
}

/**
 * The requests that save one unit's plan, in order, as [part, request].
 * `unitId` null is the user's own unit: { approver, admin, removeFrom } (removeFrom: the own unit's id, to take off the
 * roles given apart there, or null). Any other unit: { roles, departmentId, held } - all its roles as they should be;
 * none left removes the unit.
 */
function steps(uuid, unitId, plan) {
  const { reason } = plan;
  if (unitId === null) {
    return [
      plan.approver.length && ['roles', () => peopleApi.assignApprover({ uuid, reason, role_assignments: plan.approver })],
      plan.admin.length && ['admin', () => peopleApi.assignAdmin({ uuid, reason, role_assignments: plan.admin })],
      plan.removeFrom != null && ['separate', () => peopleApi.removeUnitRoles(uuid, plan.removeFrom, reason)],
    ].filter(Boolean);
  }
  if (!plan.roles.length) return [['unit', () => peopleApi.removeUnitRoles(uuid, unitId, reason)]];
  const body = { department_id: plan.departmentId, roles: plan.roles, reason };
  return [['unit', () => (plan.held ? peopleApi.updateUnitRoles(uuid, unitId, body) : peopleApi.addUnitRoles(uuid, { unit_id: unitId, ...body }))]];
}

/** Saves one unit's permissions; resolves to the parts saved, or throws SaveFailure with those saved before it failed. */
export async function saveUnitPermissions(uuid, unitId, plan) {
  const saved = [];
  try {
    for (const [part, request] of steps(uuid, unitId, plan)) {
      await request();
      saved.push(part);
    }
  } catch (e) {
    throw new SaveFailure(toApiError(e, 'השמירה נכשלה.'), saved);
  }
  return saved;
}

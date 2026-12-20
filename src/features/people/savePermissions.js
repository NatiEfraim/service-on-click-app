import { toApiError } from '@/lib/api/client';
import { peopleApi } from '@/lib/api/endpoints';

/** A save that failed part-way: carries the API error and the parts that were already saved. */
export class SaveFailure extends Error {
  constructor(apiError, saved) {
    super(apiError.message);
    this.apiError = apiError;
    this.saved = saved;
  }
}

/** The toast shown after a save. */
export function successMessage() {
  return 'ההרשאות עודכנו ונרשמו בהיסטוריית השינויים.';
}

/** One unit step of the plan (unitSteps in unitRoles.js): add = POST, save = PUT, remove = DELETE. */
function runUnitStep(uuid, step) {
  if (step.action === 'add') return peopleApi.addUnitRoles(uuid, step.body);
  if (step.action === 'save') return peopleApi.saveUnitRoles(uuid, step.unitId, step.body);
  return peopleApi.removeUnitRoles(uuid, step.unitId, step.reason);
}

/**
 * Runs a permissions save plan against the API (approver roles, then commander roles, then the roles in other units),
 * and returns the saved parts. Throws SaveFailure (with the parts already saved) when a step fails.
 */
export async function savePermissionsPlan(uuid, plan) {
  const saved = [];
  try {
    if (plan.approver.length) {
      await peopleApi.assignApprover({ uuid, reason: plan.reason, role_assignments: plan.approver });
      saved.push('roles');
    }
    if (plan.admin.length) {
      await peopleApi.assignAdmin({ uuid, reason: plan.reason, role_assignments: plan.admin });
      saved.push('admin');
    }
    for (const step of plan.units ?? []) {
      await runUnitStep(uuid, step);
      if (!saved.includes('units')) saved.push('units');
    }
  } catch (e) {
    throw new SaveFailure(toApiError(e, 'השמירה נכשלה.'), saved);
  }
  return saved;
}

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

/**
 * Runs a permissions save plan against the API (approver roles, then commander roles), and returns the saved parts.
 * Throws SaveFailure (with the parts already saved) when a step fails.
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
  } catch (e) {
    throw new SaveFailure(toApiError(e, 'השמירה נכשלה.'), saved);
  }
  return saved;
}

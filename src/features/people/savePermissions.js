import { toApiError } from '@/lib/api/client';
import { peopleApi } from '@/lib/api/endpoints';

export class SaveFailure extends Error {
  constructor(apiError, saved) {
    super(apiError.message);
    this.apiError = apiError;
    this.saved = saved;
  }
}

export function successMessage() {
  return 'ההרשאות עודכנו ונרשמו בהיסטוריית השינויים.';
}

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

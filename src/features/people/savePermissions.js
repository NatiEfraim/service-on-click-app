import { toApiError } from '@/lib/api/client';
import { peopleApi } from '@/lib/api/endpoints';

export class SaveFailure extends Error {
  constructor(apiError, saved) {
    super(apiError.message);
    this.apiError = apiError;
    this.saved = saved;
  }
}

export function successMessage(saved) {
  const roles = saved.includes('roles') || saved.includes('admin');
  const org = saved.includes('unit') || saved.includes('department');
  if (roles && org) return 'הפרטים עודכנו. שינוי ההרשאות נרשם בהיסטוריית השינויים.';
  if (roles) return 'ההרשאות עודכנו ונרשמו בהיסטוריית השינויים.';
  if (saved.includes('unit')) return 'שיוך היחידה עודכן.';
  return 'שיוך המחלקה עודכן.';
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

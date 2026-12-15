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

/** The toast shown after a save, by which parts were saved. */
export function successMessage(saved) {
  const roles = saved.includes('roles') || saved.includes('admin');
  const org = saved.includes('unit') || saved.includes('department');
  if (roles && org) return 'הפרטים עודכנו. שינוי ההרשאות נרשם בהיסטוריית השינויים.';
  if (roles) return 'ההרשאות עודכנו ונרשמו בהיסטוריית השינויים.';
  if (saved.includes('unit')) return 'שיוך היחידה עודכן.';
  return 'שיוך המחלקה עודכן.';
}

/**
 * Runs a permissions save plan against the API in the order the backend needs, and returns the saved parts.
 * Throws SaveFailure (with the parts already saved) when a step fails.
 */
export async function savePermissionsPlan(uuid, plan) {
  const saved = [];
  try {
    const unitFirst = plan.unit && plan.unit.departmentId !== null;
    const unitLast = plan.unit && plan.unit.departmentId === null;
    const withGrant = !plan.unit && plan.officer && plan.department !== undefined && plan.department !== null && plan.approver.length > 0;

    if (unitFirst) {
      await peopleApi.setUnit(uuid, plan.unit.unitId, plan.unit.departmentId);
      saved.push('unit');
    }
    if (!plan.unit && plan.department !== undefined && plan.department !== null && !withGrant) {
      await peopleApi.setDepartment(uuid, plan.department);
      saved.push('department');
    }
    if (plan.approver.length) {
      await peopleApi.assignApprover({
        uuid,
        reason: plan.reason,
        role_assignments: plan.approver,
        ...(withGrant ? { department_id: plan.department } : {}),
      });
      saved.push('roles');
      if (withGrant) saved.push('department');
    }
    if (plan.admin.length) {
      await peopleApi.assignAdmin({ uuid, reason: plan.reason, role_assignments: plan.admin });
      saved.push('admin');
    }
    if (unitLast) {
      await peopleApi.setUnit(uuid, plan.unit.unitId, plan.unit.departmentId);
      saved.push('unit');
    }
    if (!plan.unit && plan.department === null) {
      await peopleApi.setDepartment(uuid, null);
      saved.push('department');
    }
  } catch (e) {
    throw new SaveFailure(toApiError(e, 'השמירה נכשלה.'), saved);
  }
  return saved;
}

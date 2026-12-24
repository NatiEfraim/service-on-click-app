/** The role filter of the people screens: one entry per label (the two רמ"ד תו"ב roles are one), by Spatie role names. */
export const ROLE_FILTERS = [
  { value: 'admin', roles: ['admin'] },
  { value: 'approver', roles: ['approver'] },
  { value: 'vice_approver', roles: ['vice_approver'] },
  { value: 'control_officer', roles: ['transportation_control_officer', 'out_unit_food_control_officer'], label: 'רמ"ד תו"ב' },
  { value: 'infosec_officer', roles: ['infosec_officer'] },
  { value: 'admin_infosec', roles: ['admin_infosec'] },
  { value: 'ict_handler', roles: ['ict_handler'] },
  { value: 'admin_ict', roles: ['admin_ict'] },
  { value: 'department_security_officer', roles: ['department_security_officer'] },
  { value: 'interview_coordinator', roles: ['interview_coordinator'] },
];

export const NO_FILTERS = { role: '', unit: '', department: '' };

/** The filters inside the site's chosen units (null: all): a unit or a department of another one is dropped. */
export function filtersWithin(filters, selected, departments) {
  if (!selected) return filters;
  const unit = selected.length > 1 && selected.includes(Number(filters.unit)) ? filters.unit : '';
  const of = (departments ?? []).find((department) => String(department.id) === String(filters.department));
  return { ...filters, unit, department: of && selected.includes(of.unit_id) ? filters.department : '' };
}

/** The filters as the server takes them: ?roles=a,b&unit_id=&department_id= (empty ones are dropped by the request). */
export function peopleParams({ role, unit, department }) {
  return {
    roles: ROLE_FILTERS.find((option) => option.value === role)?.roles,
    unit_id: unit || undefined,
    department_id: department || undefined,
  };
}

export const SAVED_PART_LABEL = {
  roles: 'ההרשאות לתחומים',
  admin: 'תפקידי הפיקוד (מפקד מחנה / מפקד תקשוב)',
  separate: 'הסרת התפקידים שניתנו בנפרד',
  unit: 'התפקידים ביחידה',
};

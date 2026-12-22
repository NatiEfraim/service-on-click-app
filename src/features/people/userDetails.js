export function userDetails(person, draft) {
  const result = {};
  for (const [field, key] of [['firstName', 'first_name'], ['surname', 'surname'], ['phone', 'phone']]) {
    const value = typeof person?.[key] === 'string' ? person[key].trim() : '';
    result[field] = value || draft[field] || '';
    result[field + 'Locked'] = Boolean(value);
  }
  result.fullName = [result.firstName.trim(), result.surname.trim()].filter(Boolean).join(' ');
  return result;
}

/** Thrown by saveUserDetails when a step fails: `saved` lists the steps that went through before it ('details'). */
export class DetailsSaveFailure extends Error {
  constructor(cause, failed, saved) {
    super(cause?.message ?? 'השמירה נכשלה.');
    this.cause = cause;
    this.failed = failed;
    this.saved = saved;
  }
}

/**
 * Saves the details dialog one step after the other: the phone / rank (body, or null to skip), then either the unit
 * together with its department (unitId, or undefined to skip) or the department alone (departmentId, or undefined to
 * skip). Returns the server messages of the steps that ran.
 */
export async function saveUserDetails(api, uuid, { body, unitId, departmentId }) {
  const saved = [];
  const messages = [];
  const steps = [];
  if (body) steps.push(['details', () => api.setDetails(uuid, body)]);
  if (unitId !== undefined) steps.push(['unit', () => api.setUnit(uuid, unitId, departmentId ?? null)]);
  else if (departmentId !== undefined) steps.push(['department', () => api.setDepartment(uuid, departmentId)]);
  for (const [name, run] of steps) {
    try {
      const result = await run();
      if (result?.message) messages.push(result.message);
    } catch (e) {
      throw new DetailsSaveFailure(e, name, saved);
    }
    saved.push(name);
  }
  return { saved, messages };
}

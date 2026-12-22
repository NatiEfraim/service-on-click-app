import { isTopicType } from '@/lib/topicTypes';

let pending = null;
const REPEAT_TTL_MS = 5 * 60_000;

export function clearRepeat() {
  pending = null;
}

export const canRepeatRequest = (typeId) => isTopicType(typeId);

export function rememberRepeat(typeId, fields) {
  if (!canRepeatRequest(typeId)) return false;
  pending = {
    typeId: Number(typeId),
    fields: (fields ?? [])
      .filter((item) => ['string', 'number'].includes(typeof item.value))
      .map((item) => ({ form_field_id: item.form_field_id, field_name: item.field_name, value: item.value })),
    expires: Date.now() + REPEAT_TTL_MS,
  };
  return true;
}

export function peekRepeat(typeId) {
  return pending && pending.typeId === Number(typeId) && pending.expires > Date.now() ? pending.fields : null;
}

export function repeatValues(fields, previous = []) {
  const result = {};
  for (const field of fields) {
    if (
      !['text', 'textarea', 'number'].includes(field.kind) ||
      field.section === 'handler' ||
      field.autofillKey ||
      field.lookupSource ||
      field.dependsOn ||
      /date|time|until|department|handler|approv|status|personal|phone|name|rank/i.test(field.fieldName)
    )
      continue;
    const old = previous.find((item) => Number(item.form_field_id) === Number(field.id) && item.field_name === field.fieldName);
    if (old && ['string', 'number'].includes(typeof old.value)) result[field.id] = old.value;
  }
  return result;
}

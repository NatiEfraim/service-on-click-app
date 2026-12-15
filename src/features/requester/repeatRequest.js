import { isTopicType } from '@/lib/topicTypes';

// "Order again" (הזמן שוב): only for requests outside מפקדת מחנה. The camp types are exactly the non-topic ones
// (CategoryGroup.sectionOf -> 'service', people.js isCampType = !isTopicType), so the topic types are the ones allowed.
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

// The remembered values for this type, without using them up (the form clears them when it closes).
export function peekRepeat(typeId) {
  return pending && pending.typeId === Number(typeId) && pending.expires > Date.now() ? pending.fields : null;
}

// Only free-text values carry over; dates, choices, lookups, personal and handler fields are filled again.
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

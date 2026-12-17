import { validateValue } from '@/lib/form-fields';
import { choicePath } from './requesterData';

/** The error message for one request-form field, or '' when its value is valid. */
export function fieldError(field, raw, typed) {
  // not open yet: the field it waits for says what is missing
  if (field.waitsFor) return '';
  if (field.kind === 'multi') {
    const picked = Array.isArray(raw) ? raw : [];
    return picked.length || !field.required ? '' : field.rules.required ?? 'שדה חובה';
  }
  const value = String(raw ?? '').trim();
  if (field.kind === 'declaration') return value === '1' || !field.required ? '' : field.rules.messages.accepted ?? field.rules.required ?? 'יש לאשר את ההצהרה';
  if (field.kind === 'select') {
    if (!value) return field.required ? field.rules.required ?? 'שדה חובה' : '';
    const chosen = choicePath(field.options, value).at(-1);
    if (!chosen) return 'יש לבחור אפשרות מהרשימה';
    if (chosen?.children.length) return 'יש לבחור תת-אפשרות';
    if (chosen?.isInput) {
      const text = String(typed ?? '').trim();
      if (!text) return `יש להזין ערך עבור "${chosen.name}"`;
      if (chosen.inputType === 'number' && Number.isNaN(Number(text))) return 'יש להזין מספר';
    }
    return '';
  }
  return validateValue(field.rules, value, { required: field.required, kind: field.inputType }) ?? '';
}

export const flatten = (fields, depth = 0) => fields.flatMap((field) => [{ ...field, depth }, ...flatten(field.children, depth + 1)]);

export function spanOf(field, columns) {
  if (field.depth || field.kind === 'declaration') return columns;
  if (columns === 4) return Math.min(field.colSpan, 4);
  return field.kind === 'textarea' || field.kind === 'multi' ? 2 : 1;
}

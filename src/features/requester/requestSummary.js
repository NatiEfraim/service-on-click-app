import { fmtDate } from '@/lib/format';
import { choicePath, leafChoices } from './requesterData';

const isEmpty = (value) => value === undefined || value === null || String(value).trim() === '';

/** The text one filled field shows in the summary, or '' when there is nothing to show. */
export function displayValue(field, raw, typed) {
  if (field.kind === 'multi') {
    const picked = new Set((Array.isArray(raw) ? raw : []).map(String));
    return leafChoices(field.options).filter((leaf) => picked.has(String(leaf.id))).map((leaf) => leaf.label).join(', ');
  }
  if (isEmpty(raw)) return '';
  const value = String(raw).trim();
  if (field.kind === 'declaration') return value === '1' ? 'אושר' : '';
  if (field.kind === 'select' || field.options?.length) {
    const path = choicePath(field.options ?? [], value);
    if (!path.length) return field.kind === 'select' ? '' : value;
    const names = path.map((option) => option.name).join(' › ');
    const extra = path.at(-1).isInput ? String(typed ?? '').trim() : '';
    return extra ? `${names}: ${extra}` : names;
  }
  if (field.inputType === 'date') return fmtDate(value);
  return value;
}

const isRequesterField = (field) => Boolean(field.autofillKey) || field.lookupSource === 'person';

// the urgency field (an org-sourced select, named like "urgency" / "דחיפות") is shown as a red pill in the review
const isUrgentField = (field) => field.kind === 'select' && /דחיפ|urgen/i.test(`${field.fieldName ?? ''} ${field.label ?? ''}`);

/**
 * The read-only summary shown before sending: sections of { key, title, focusId, rows }, each row { id, label, value, locked, urgent }.
 * Empty fields are left out, and so is a section with nothing in it.
 */
export function buildSummary({ fields, values = {}, typed = {}, files = [], allowsFiles = true, locked = new Set() }) {
  const rowOf = (field) => ({ id: field.id, label: field.label, value: displayValue(field, values[field.id], typed[field.id]), locked: locked.has(field.id), urgent: isUrgentField(field) });
  const section = (key, title, list) => ({ key, title, focusId: list[0] ? `rq-${list[0].id}` : null, rows: list.map(rowOf).filter((row) => row.value !== '') });
  const sections = [
    section('requester', 'פרטי המבקש', fields.filter(isRequesterField)),
    section('request', 'פרטי הבקשה', fields.filter((field) => !isRequesterField(field))),
  ];
  if (allowsFiles) {
    sections.push({ key: 'files', title: 'קבצים מצורפים', focusId: 'rq-files', rows: files.map((file, index) => ({ id: `file-${index}`, label: '', value: file.name, locked: false, file: true })) });
  }
  return sections.filter((entry) => entry.rows.length > 0);
}

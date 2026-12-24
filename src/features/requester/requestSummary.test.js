import { describe, expect, it } from 'vitest';
import { buildSummary, displayValue } from './requestSummary';

const opt = (id, name, children = [], extra = {}) => ({ id, name, children, ...extra });
const base = { options: [], kind: 'text', inputType: 'text', autofillKey: null, lookupSource: null };

describe('displayValue', () => {
  it('shows choice names, not ids, with the typed extra', () => {
    const field = { ...base, kind: 'select', options: [opt(1, 'רכב', [opt(2, 'אחר', [], { isInput: true })])] };
    expect(displayValue(field, '2', 'משאית')).toBe('רכב › אחר: משאית');
    expect(displayValue(field, '99')).toBe('');
  });
  it('lists picked multi choices in option order', () => {
    const field = { ...base, kind: 'multi', options: [opt(1, 'א'), opt(2, 'ב'), opt(3, 'ג')] };
    expect(displayValue(field, ['3', '1'])).toBe('א, ג');
    expect(displayValue(field, [])).toBe('');
  });
  it('formats dates, keeps times and text, marks declarations', () => {
    expect(displayValue({ ...base, inputType: 'date' }, '2026-12-15')).toBe('15/12/2026');
    expect(displayValue({ ...base, inputType: 'time' }, '08:30')).toBe('08:30');
    expect(displayValue(base, '  שלום ')).toBe('שלום');
    expect(displayValue({ ...base, kind: 'declaration' }, '1')).toBe('אושר');
    expect(displayValue({ ...base, kind: 'declaration' }, '')).toBe('');
  });
});

describe('buildSummary', () => {
  const fields = [
    { ...base, id: 1, label: 'מספר אישי', lookupSource: 'person' },
    { ...base, id: 2, label: 'שם', autofillKey: 'name' },
    { ...base, id: 3, label: 'הערות' },
    { ...base, id: 4, label: 'סיבה' },
  ];
  it('groups requester details apart, drops empty fields and lists files by name', () => {
    const sections = buildSummary({ fields, values: { 1: '1234567', 2: 'דנה', 4: 'בדיקה' }, files: [{ name: 'a.pdf' }], locked: new Set([2]) });
    expect(sections.map((section) => section.key)).toEqual(['requester', 'request', 'files']);
    expect(sections[0].rows.map((row) => [row.label, row.value, row.locked])).toEqual([['מספר אישי', '1234567', false], ['שם', 'דנה', true]]);
    expect(sections[1].rows.map((row) => row.label)).toEqual(['סיבה']);
    expect(sections[1].focusId).toBe('rq-3');
    expect(sections[2].rows[0].value).toBe('a.pdf');
  });
  it('flags the urgency field so the review shows it as a pill', () => {
    const urgency = { ...base, id: 5, kind: 'select', fieldName: 'urgency', label: 'רמת דחיפות', options: [opt(1, 'גבוהה')] };
    const unit = { ...base, id: 6, kind: 'select', fieldName: 'unit', label: 'יחידה', options: [opt(2, 'מדור')] };
    const sections = buildSummary({ fields: [...fields, urgency, unit], values: { 4: 'בדיקה', 5: '1', 6: '2' } });
    expect(sections[0].rows.map((row) => [row.label, row.urgent])).toEqual([['סיבה', false], ['רמת דחיפות', true], ['יחידה', false]]);
  });
  it('leaves out empty sections and files when not allowed', () => {
    const sections = buildSummary({ fields: [fields[2]], values: { 3: 'x' }, files: [{ name: 'a.pdf' }], allowsFiles: false });
    expect(sections.map((section) => section.key)).toEqual(['request']);
  });
});

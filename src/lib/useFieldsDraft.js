'use client';

import { useState } from 'react';
import { fieldKind, validateValue } from './form-fields';

const savedText = (field) => (field.value == null ? '' : String(field.value));

export const draftText = (field, typed) => typed[field.key] ?? savedText(field);

export function draftProblems(fields, typed, { allowEmpty = false } = {}) {
  const problems = {};
  for (const field of fields) {
    if (!field.editable) continue;
    const problem = validateValue(field.rules, draftText(field, typed), { required: Boolean(field.required) && !allowEmpty, kind: fieldKind(field.typeName).inputType });
    if (problem) problems[field.key] = problem;
  }
  return problems;
}

export function draftChanges(fields, typed) {
  const changed = fields.filter((field) => field.editable && draftText(field, typed) !== savedText(field));
  return Object.fromEntries(changed.map((field) => [field.key, draftText(field, typed)]));
}

export function useFieldsDraft(fields) {
  const [typed, setTyped] = useState({});
  const [errors, setErrors] = useState({});

  return {
    errors,
    setErrors,
    touched: Object.keys(typed).length > 0,
    changes: draftChanges(fields, typed),
    textOf: (field) => draftText(field, typed),
    edit: (key, value) => {
      setTyped((current) => ({ ...current, [key]: value }));
      setErrors(({ [key]: _fixed, ...rest }) => rest);
    },
    clear: () => setTyped({}),
    isValid: (options) => {
      const problems = draftProblems(fields, typed, options);
      setErrors(problems);
      return !Object.keys(problems).length;
    },
  };
}

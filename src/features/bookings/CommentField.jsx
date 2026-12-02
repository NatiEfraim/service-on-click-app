'use client';

import { useId } from 'react';
import { fieldErrors } from '@/components/ui/Feedback';
import { COMMENT_MAX } from '@/lib/labels';

const NOT_HEBREW = /[^א-ת ]/gu;
const ONLY_HEBREW = 'ניתן להקליד אותיות בעברית ורווחים בלבד';

export function CommentField({ label, value, onChange, error = '', onError, rows = 3, autoFocus = false }) {
  const id = useId();
  const { a11y, error: errorLine } = fieldErrors(id, { comment: error });
  return (
    <>
      <label className="field">
        <span>{label}</span>
        <textarea
          className="input"
          rows={rows}
          value={value}
          maxLength={COMMENT_MAX}
          autoFocus={autoFocus}
          placeholder={`אותיות בעברית ורווחים בלבד, עד ${COMMENT_MAX} תווים`}
          {...a11y('comment')}
          onChange={(event) => {
            const typed = event.target.value;
            const clean = typed.replace(NOT_HEBREW, '');
            onChange(clean);
            onError?.(clean === typed ? '' : ONLY_HEBREW);
          }}
        />
      </label>
      {errorLine('comment')}
    </>
  );
}

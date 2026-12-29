'use client';

import { useId } from 'react';
import { fieldErrors } from '@/components/ui/Feedback';
import { cleanComment, COMMENT_CHARACTERS_ERROR, COMMENT_MAX } from '@/lib/labels';

export function CommentField({ label, value, onChange, error = '', onError, rows = 3, autoFocus = false, maxLength = COMMENT_MAX }) {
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
          maxLength={maxLength}
          autoFocus={autoFocus}
          placeholder={`עברית, אנגלית, ספרות וסימנים, עד ${maxLength} תווים`}
          {...a11y('comment')}
          onChange={(event) => {
            const field = event.target;
            const typed = field.value;
            const clean = cleanComment(typed);
            if (clean !== typed) {
              const caret = cleanComment(typed.slice(0, field.selectionStart)).length;
              field.value = clean;
              field.setSelectionRange(caret, caret);
            }
            onChange(clean);
            onError?.(clean.length === typed.length ? '' : COMMENT_CHARACTERS_ERROR);
          }}
        />
      </label>
      {errorLine('comment')}
    </>
  );
}

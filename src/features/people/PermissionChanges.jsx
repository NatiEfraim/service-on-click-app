'use client';

import { useId } from 'react';
import { fieldErrors } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { Reveal } from '@/components/ui/Reveal';
import { REASON_MAX } from './permissions';

/** How many changes wait for saving, and the reason they are saved with. `asked` opens the reason with no changes. */
export function PermissionChanges({ count, asked = false, reason, problem, disabled, onReason }) {
  const ids = useId();
  const { a11y, error } = fieldErrors(ids, { reason: problem });
  return (
    <>
      <p className={`ppl-summary${count ? ' has' : ''}`} role="status">
        {count ? `${count} שינויים ממתינים לשמירה.` : 'לא סומנו שינויים.'}
      </p>

      <Reveal open={count > 0 || asked} className="ppl-reason-reveal" innerClassName="ppl-reason">
        <Field label="סיבת שינוי ההרשאות (חובה כשמשנים הרשאות)">
          <input
            className="input"
            value={reason}
            maxLength={REASON_MAX}
            placeholder='לדוגמה: מינוי למש"ק תחום המזון'
            aria-required="true"
            {...a11y('reason')}
            disabled={disabled}
            onChange={(event) => onReason(event.target.value)}
          />
        </Field>
        {error('reason')}
      </Reveal>
    </>
  );
}

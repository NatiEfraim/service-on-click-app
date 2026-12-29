'use client';

import { Notice } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { ClosedUnitHint } from './ClosedUnitHint';
import { missingStep, STEP_REASON, stepAction, unitSteps } from './unitReadiness';
import './org.css';

export function UnitSteps({ unit, vaticanId = null }) {
  const missing = missingStep(unit, vaticanId);
  if (!missing) return null;
  return (
    <Notice tone="warn">
      <div className="unit-steps" role="status">
        <b>עדיין אי אפשר להוסיף משתמשים ליחידה הזו</b>
        <ol>
          {unitSteps(unit, vaticanId).map((step) => (
            <li key={step.id} className={step.done ? 'is-done' : step.id === missing ? 'is-next' : undefined}>
              <span className="unit-step-mark">{step.done ? <Icon name="check" /> : null}</span>
              <span>
                {step.label}
                <span className="sr">{step.done ? ' - הושלם' : ' - עוד לא'}</span>
              </span>
            </li>
          ))}
        </ol>
        <ClosedUnitHint text={STEP_REASON[missing]} action={stepAction(missing, { unitId: unit?.id, vaticanId })} />
      </div>
    </Notice>
  );
}

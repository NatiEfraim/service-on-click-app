'use client';

import Link from 'next/link';
import { useState } from 'react';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { useSession } from '@/providers/SessionProvider';
import { ALL_WINDOW_DAYS } from './constants';
import { FullRouteDialog } from './FullRouteDialog';
import { openCountOf, stepHref, stepStatusHref, workflowSteps } from './workflow-steps';

const windowText = (days) => (days >= ALL_WINDOW_DAYS ? 'בכל התקופה' : `ב-${days} הימים האחרונים`);

function noteOf(step, days) {
  if (step.id === 'received') return `נפתחו ${windowText(days)}`;
  if (step.id === 'closed') return `נסגרו ${windowText(days)}`;
  return step.count === 1 ? 'קריאה פתוחה' : 'קריאות פתוחות';
}

export const stagesId = (bookingTypeId) => `stages-${bookingTypeId}`;

export function FullRouteButton({ bookingTypeId }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" icon="layers" onClick={() => setOpen(true)}>
        המסלול המלא
      </Button>
      {open ? <FullRouteDialog bookingTypeId={bookingTypeId} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function MaybeLink({ href, className, label, children }) {
  return href ? (
    <Link href={href} className={className} aria-label={label}>
      {children}
    </Link>
  ) : (
    <span className={className}>{children}</span>
  );
}

function Step({ step, number, bookingTypeId, days, late }) {
  return (
    <li className="flow-step" style={{ '--c': step.color }}>
      <MaybeLink href={stepHref(step, bookingTypeId)} className="flow-top" label={`${step.label}: ${step.count} קריאות פתוחות. הצגת הקריאות`}>
        <span className="flow-name">
          <i className="flow-no">{number}</i>
          {step.label}
        </span>
        <span className="flow-figure">
          <b>{step.count}</b>
          <span className="flow-note">{noteOf(step, days)}</span>
        </span>
        {late ? <span className="flow-late">{late === 1 ? 'אחת חורגת מהיעד' : `${late} חורגות מהיעד`}</span> : null}
      </MaybeLink>
      {step.statuses.length ? (
        <ul>
          {step.statuses.map((status) => (
            <li key={status.id}>
              <MaybeLink href={stepStatusHref(step, status, bookingTypeId)} className={`flow-status${status.count ? '' : ' none'}`} label={`${status.label}: ${status.count}. הצגת הקריאות`}>
                <i className={`flow-dot ${status.tone}`} />
                <span>{status.label}</span>
                <b>{status.count}</b>
              </MaybeLink>
            </li>
          ))}
        </ul>
      ) : null}
      <span className="flow-arrow" aria-hidden="true">
        <Icon name="left" />
      </span>
    </li>
  );
}

export function WorkflowSections({ workflow, bookingTypeIds, analysis = {}, single = false }) {
  const { catalog, typeName } = useSession();
  const figuresOf = new Map((workflow?.booking_types ?? []).map((figures) => [figures.booking_type_id, figures]));

  return bookingTypeIds.map((id) => {
    const steps = workflowSteps(id, catalog, figuresOf.get(id));
    if (!steps.length) return null;
    return (
      <section key={id} id={stagesId(id)} className="flow" aria-label={`שלבי הטיפול: ${typeName(id)}`}>
        {single ? null : (
          <header>
            <DomainBadge bookingTypeId={id} size="sm" />
            <h3>
              <Link href={`/dashboard?types=${id}`}>{typeName(id)}</Link>
            </h3>
            <span className="hint">{openCountOf(steps)} פתוחות</span>
            <FullRouteButton bookingTypeId={id} />
          </header>
        )}
        <ol>
          {steps.map((step, index) => (
            <Step key={step.id} step={step} number={index + 1} bookingTypeId={id} days={workflow.window_days} late={single ? analysis[step.id]?.breached_open : 0} />
          ))}
        </ol>
      </section>
    );
  });
}

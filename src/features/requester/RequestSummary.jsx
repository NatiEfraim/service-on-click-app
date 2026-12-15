'use client';

import { useLayoutEffect, useRef } from 'react';
import { TypePicture } from '@/components/booking/TypePicture';
import { Icon } from '@/components/ui/Icon';
import { buildSummary } from './requestSummary';

/** The read-only review shown before a request is sent; onEdit(focusId) goes back to the form at that section. */
export function RequestSummary({ type, fields, values, typed, files, allowsFiles, locked, busy = false, onEdit }) {
  const sections = buildSummary({ fields, values, typed, files, allowsFiles, locked });
  const heading = useRef(null);
  useLayoutEffect(() => heading.current?.focus({ preventScroll: true }), []);

  return (
    <div className="rq-summary">
      <div className="rq-summary-head">
        <span className="ic"><TypePicture typeId={type.id} src={type.img} /></span>
        <div>
          <h2 ref={heading} tabIndex={-1}>סיכום הבקשה</h2>
          <p className="muted">{type.name} · יש לבדוק את הפרטים לפני השליחה</p>
        </div>
      </div>
      {sections.map((section) => (
        <section key={section.key} className="rq-summary-section" aria-labelledby={`rq-sum-${section.key}`}>
          <header>
            <h3 id={`rq-sum-${section.key}`}>{section.title}</h3>
            <button type="button" className="rq-link" disabled={busy} onClick={() => onEdit(section.focusId)} aria-label={`עריכת ${section.title}`}>
              <Icon name="edit" />
              ערוך
            </button>
          </header>
          {section.key === 'files' ? (
            <ul className="rq-files rq-summary-files">
              {section.rows.map((row) => (
                <li key={row.id}>
                  <Icon name={/\.pdf$/i.test(row.value) ? 'file' : 'image'} />
                  <span>{row.value}</span>
                </li>
              ))}
            </ul>
          ) : (
            <dl>
              {section.rows.map((row) => (
                <div key={row.id} className="rq-summary-row">
                  <dt>{row.label}</dt>
                  <dd>
                    {row.value}
                    {row.locked ? <span className="rq-sap">נתון נגזר מהמערכת SAP</span> : null}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      ))}
    </div>
  );
}

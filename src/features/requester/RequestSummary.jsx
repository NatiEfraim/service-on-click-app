'use client';

import { Fragment, useLayoutEffect, useRef } from 'react';
import { TypePicture } from '@/components/booking/TypePicture';
import { FadeIn } from '@/components/ui/FadeIn';
import { Icon } from '@/components/ui/Icon';
import { buildSummary } from './requestSummary';

const WIDE_VALUE_LENGTH = 30;

export function TicketTear() {
  return <div className="rq-tk-tear" aria-hidden="true" />;
}

function SectionHeader({ section }) {
  return (
    <header>
      <h3 id={`rq-sum-${section.key}`}>{section.title}</h3>
    </header>
  );
}

function RowValue({ row }) {
  return (
    <>
      {row.urgent ? <span className="rq-tk-pill">{row.value}</span> : row.value}
      {row.locked ? <span className="rq-sap">נתון נגזר מהמערכת SAP</span> : null}
    </>
  );
}

function FilesList({ rows }) {
  return (
    <ul className="rq-files rq-summary-files">
      {rows.map((row) => (
        <li key={row.id}>
          <Icon name={/\.pdf$/i.test(row.value) ? 'file' : 'image'} />
          <span>{row.value}</span>
        </li>
      ))}
    </ul>
  );
}

export function RequestSummary({ type, fields, values, typed, files, allowsFiles, locked }) {
  const sections = buildSummary({ fields, values, typed, files, allowsFiles, locked });
  const heading = useRef(null);
  useLayoutEffect(() => heading.current?.focus({ preventScroll: true }), []);
  let step = 0;
  return (
    <FadeIn>
      <div className="rq-summary rq-tk">
        <div className="rq-tk-band">
          <span className="rq-tk-type"><TypePicture typeId={type.id} src={type.img} /></span>
          <div className="rq-tk-ttl">
            <h2 ref={heading} tabIndex={-1}>סיכום הבקשה</h2>
            <p>{type.name} · יש לבדוק את הפרטים לפני השליחה</p>
          </div>
          <span className="rq-tk-stamp">טרם נשלח</span>
        </div>
        {sections.map((section) => (
          <Fragment key={section.key}>
            {section.key === 'files' ? <TicketTear /> : null}
            <section className="rq-tk-sec" aria-labelledby={`rq-sum-${section.key}`}>
              <SectionHeader section={section} />
              {section.key === 'files' ? (
                <FilesList rows={section.rows} />
              ) : (
                <dl className="rq-tk-grid">
                  {section.rows.map((row) => {
                    const cell = step++;
                    return (
                      <div key={row.id} className={`rq-tk-cell${row.value.length > WIDE_VALUE_LENGTH ? ' wide' : ''}`} style={{ '--i': cell }}>
                        <dt>{row.label}</dt>
                        <dd><RowValue row={row} /></dd>
                      </div>
                    );
                  })}
                </dl>
              )}
            </section>
          </Fragment>
        ))}
      </div>
    </FadeIn>
  );
}

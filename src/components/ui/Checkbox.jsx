'use client';

import { useEffect, useRef } from 'react';

/**
 * The console's checkbox: a rounded box that fills with its colour (`--cbx`, the accent by default; e.g. a booking's
 * domain colour) and draws its check mark in, a dash when `indeterminate` (some of a group). A real <input> underneath
 * (hidden, still focusable), so the keyboard, the form and screen readers work as with any checkbox. `children` is the
 * label beside it; without one, give it an `aria-label`. Styles: components.css (.cbx).
 */
export function Checkbox({ checked, indeterminate = false, onChange, disabled = false, className = '', tip, style, children, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <label className={`cbx${className ? ` ${className}` : ''}`} data-tip={tip} style={style}>
      <input ref={ref} type="checkbox" checked={checked} disabled={disabled} onChange={onChange} {...rest} />
      <span className="cbx-box" aria-hidden>
        <svg viewBox="0 0 16 16">
          <path className="cbx-check" d="M3.6 8.4 6.6 11.3 12.4 4.9" />
          <path className="cbx-dash" d="M4.5 8h7" />
        </svg>
      </span>
      {children ? <span className="cbx-label">{children}</span> : null}
    </label>
  );
}

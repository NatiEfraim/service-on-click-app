'use client';

export function Reveal({ open, className = '', innerClassName = '', fade = true, id, children }) {
  return (
    <div
      id={id}
      className={`reveal${open ? ' open' : ''}${fade ? ' fade' : ''}${className ? ` ${className}` : ''}`}
      data-open={open ? '' : undefined}
      inert={!open}
    >
      <div className={`reveal-inner${innerClassName ? ` ${innerClassName}` : ''}`}>{children}</div>
    </div>
  );
}

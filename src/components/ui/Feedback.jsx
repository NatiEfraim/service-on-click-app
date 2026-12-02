'use client';

import { ApiError } from '@/lib/api/client';
import { Button } from './Button';
import { Icon } from './Icon';
import { Fold } from './Fold';

export function Notice({ tone = '', children, action, className = '', style }) {
  return (
    <div className={`notice ${tone} ${className}`.trim()} role={tone === 'bad' ? 'alert' : undefined} style={style}>
      <Icon name={tone === 'bad' || tone === 'warn' ? 'alert' : 'info'} />
      <div>{children}</div>
      {action}
    </div>
  );
}

export function ErrorNotice({ error, onRetry, title = 'לא ניתן לטעון את המסך.' }) {
  const message = error instanceof ApiError ? error.message : 'אירעה שגיאה. נסו שוב.';
  const retryable = onRetry && !(error instanceof ApiError && error.denied);
  return (
    <Notice
      tone="bad"
      action={
        retryable ? (
          <Button size="sm" onClick={onRetry}>
            נסו שוב
          </Button>
        ) : undefined
      }
    >
      <b>{title}</b> {message}
    </Notice>
  );
}

export function FormError({ children }) {
  return (
    <Fold show={Boolean(children)} className="form-err">
      <div className="err" role="alert">
        {children}
      </div>
    </Fold>
  );
}

export function FieldError({ id, children }) {
  return (
    <div id={id} className="err" aria-live="polite">
      {children}
    </div>
  );
}

export function fieldErrors(formId, errors) {
  const idOf = (name) => `${formId}-${name}-error`;
  return {
    a11y: (name) => ({
      'aria-invalid': errors[name] ? true : undefined,
      'aria-describedby': errors[name] ? idOf(name) : undefined,
    }),
    error: (name, render = (message) => message) => <FieldError id={idOf(name)}>{render(errors[name])}</FieldError>,
  };
}

export function EmptyState({ title, children }) {
  return (
    <div className="empty">
      <b>{title}</b>
      {children}
    </div>
  );
}

export function Loading({ rows = 6 }) {
  return (
    <div role="status" aria-label="טוען">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skel" style={{ width: `${92 - i * 9}%`, margin: '14px 0' }} />
      ))}
    </div>
  );
}

export function Denied({ children = 'אין לך גישה למסך זה.' }) {
  return (
    <div className="card">
      <EmptyState title="אין גישה למסך זה">{children}</EmptyState>
    </div>
  );
}

'use client';

import { ApiError } from '@/lib/api/client';
import { Button } from './Button';
import { Icon } from './Icon';
import { Fold } from './Fold';
import { FadeIn } from './FadeIn';

// show: when given, the notice folds open / closed with it (like FormError); without it the notice renders as is.
export function Notice({ show, ...props }) {
  if (show === undefined) return <NoticeBox {...props} />;
  return (
    <Fold show={Boolean(show)}>
      <NoticeBox {...props} />
    </Fold>
  );
}

// animate: the notice itself fades in on mount (no extra wrapper).
function NoticeBox({ tone = '', children, action, className = '', style, animate = false }) {
  const Tag = animate ? FadeIn : 'div';
  return (
    <Tag className={`notice ${tone} ${className}`.trim()} role={tone === 'bad' ? 'alert' : undefined} style={style}>
      <Icon name={tone === 'bad' || tone === 'warn' ? 'alert' : 'info'} />
      <div>{children}</div>
      {action}
    </Tag>
  );
}

// animate: fades the notice in when it mounts.
export function ErrorNotice({ error, onRetry, title = 'לא ניתן לטעון את המסך.', animate = false }) {
  const message = error instanceof ApiError ? error.message : 'אירעה שגיאה. נסו שוב.';
  const retryable = onRetry && !(error instanceof ApiError && error.denied);
  return (
    <Notice
      tone="bad"
      animate={animate}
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

// animate: fades the empty state in when it mounts.
export function EmptyState({ title, children, animate = false }) {
  const Tag = animate ? FadeIn : 'div';
  return (
    <Tag className="empty">
      <b>{title}</b>
      {children}
    </Tag>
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

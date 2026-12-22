export function Spinner({ size = 14, label, className = '' }) {
  return (
    <span className={`spinner${className ? ` ${className}` : ''}`} role={label ? 'status' : undefined} aria-hidden={label ? undefined : true}>
      <span className="spin" aria-hidden="true" style={{ width: size, height: size }} />
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}

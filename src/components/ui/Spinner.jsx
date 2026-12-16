// A spinning circle (the .spin of components.css). label: read out once (role="status") and kept off screen; without
// it the circle is decorative. Reduced motion: a slow opacity pulse instead of the turn (components.css .spinner).
export function Spinner({ size = 14, label, className = '' }) {
  return (
    <span className={`spinner${className ? ` ${className}` : ''}`} role={label ? 'status' : undefined} aria-hidden={label ? undefined : true}>
      <span className="spin" aria-hidden="true" style={{ width: size, height: size }} />
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}

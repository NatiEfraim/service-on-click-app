// status: green when on, red when off (for an on/off state that matters, e.g. browser alerts, a required field)
export function Switch({ checked, onChange, children, disabled, hint, status = false }) {
  return (
    <div className="st-switch-wrap">
      <label className={`st-switch${status ? " status" : ""}`}>
        <input type="checkbox" role="switch" className="sr" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
        <span className="track" aria-hidden="true" />
        <span>{children}</span>
      </label>
      {hint ? <span className="small muted">{hint}</span> : null}
    </div>
  );
}

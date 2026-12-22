export function Field({ label, as: Tag = 'label', hint, error, tour, children }) {
  const field = (
    <Tag className="field" data-tour={tour}>
      <span>{label}</span>
      {children}
    </Tag>
  );
  if (hint === undefined && error === undefined) return field;
  return (
    <div>
      {field}
      {error}
      {hint !== undefined ? <p className="small muted" style={{ margin: '4px 0 0' }}>{hint}</p> : null}
    </div>
  );
}

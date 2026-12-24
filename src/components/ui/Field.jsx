// hint: a small muted line under the field; error: a node (e.g. a FieldError) right under it. Either one wraps the field,
// the error and the hint in one <div>, so the three stay together in a grid cell.
// tour: a data-tour key, for the tutorials (features/tutorials)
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

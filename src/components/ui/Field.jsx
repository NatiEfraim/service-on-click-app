export function Field({ label, as: Tag = 'label', children }) {
  return (
    <Tag className="field">
      <span>{label}</span>
      {children}
    </Tag>
  );
}

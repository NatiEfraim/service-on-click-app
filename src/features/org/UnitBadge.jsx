export function UnitBadge({ code, selected = false, className = '' }) {
  return <span className={['code', 'org-badge', selected ? 'on' : '', className].filter(Boolean).join(' ')}>{code}</span>;
}

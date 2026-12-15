// A unit's letter badge; `selected` gives it the solid accent look that marks the unit shown below the units table.
export function UnitBadge({ code, selected = false, className = '' }) {
  return <span className={['code', 'org-badge', selected ? 'on' : '', className].filter(Boolean).join(' ')}>{code}</span>;
}

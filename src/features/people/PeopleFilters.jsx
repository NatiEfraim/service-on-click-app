'use client';

import { ClearFilters } from '@/components/ui/ClearFilters';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { ROLE_NAME } from '@/lib/labels';
import { unitDisplayName } from '@/lib/unitName';
import { useUnitSelection } from '@/lib/useUnitSelection';
import { useSession } from '@/providers/SessionProvider';
import { NO_FILTERS, ROLE_FILTERS } from './constants';

/**
 * Role, unit and department filters of the people screens (the server does the cutting). The unit shows for the super
 * admin only: any other manager sees their own unit. The department list follows the unit. Both offer only the units
 * chosen for the whole site.
 * filters: { role, unit, department } as strings; onChange gets the new object.
 */
// a searchable filter whose first choice is "everything" (the empty value)
function FilterSelect({ all, options, ...props }) {
  return <SearchSelect className="ppl-filter" searchPlaceholder="חיפוש" options={[{ value: '', label: all }, ...options]} {...props} />;
}

export function PeopleFilters({ filters, onChange }) {
  const { me, catalog } = useSession();
  const ownUnit = me.is_super_admin ? null : me.user?.unit_id ?? null;
  const { selected, includes } = useUnitSelection();
  const unitId = ownUnit ?? (filters.unit ? Number(filters.unit) : selected?.length === 1 ? selected[0] : null);
  const departments = (catalog?.departments ?? []).filter((department) => department.is_active !== false && (unitId === null ? includes(department.unit_id) : department.unit_id === unitId));
  const units = (catalog?.units ?? []).filter((unit) => unit.is_active !== false && includes(unit.id));
  const unitLabel = (id) => unitDisplayName(units.find((unit) => unit.id === id)) ?? '';
  const active = Boolean(filters.role || filters.unit || filters.department);
  const set = (patch) => onChange({ ...filters, ...patch });

  return (
    <>
      <FilterSelect
        aria-label="סינון לפי תפקיד"
        value={filters.role}
        onChange={(value) => set({ role: value })}
        all="כל התפקידים"
        options={ROLE_FILTERS.map((option) => ({ value: option.value, label: option.label ?? ROLE_NAME[option.value] }))}
      />
      {me.is_super_admin && selected?.length !== 1 ? (
        <FilterSelect
          aria-label="סינון לפי יחידה"
          value={filters.unit}
          onChange={(value) => set({ unit: value, department: '' })}
          all={selected ? 'כל היחידות שנבחרו' : 'כל היחידות'}
          options={units.map((unit) => ({ value: unit.id, label: unitDisplayName(unit) }))}
        />
      ) : null}
      <FilterSelect
        aria-label="סינון לפי מחלקה"
        value={filters.department}
        onChange={(value) => set({ department: value })}
        all="כל המחלקות"
        options={departments.map((department) => ({ value: department.id, label: unitId === null ? `${department.name} · ${unitLabel(department.unit_id)}` : department.name }))}
      />
      {active ? <ClearFilters onClick={() => onChange(NO_FILTERS)} /> : null}
    </>
  );
}

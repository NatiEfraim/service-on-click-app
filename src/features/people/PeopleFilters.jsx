'use client';

import { ClearFilters } from '@/components/ui/ClearFilters';
import { Select } from '@/components/ui/Select';
import { ROLE_NAME } from '@/lib/labels';
import { useSession } from '@/providers/SessionProvider';
import { NO_FILTERS, ROLE_FILTERS } from './constants';

/**
 * Role, unit and department filters of the people screens (the server does the cutting). The unit shows for the super
 * admin only: any other manager sees their own unit. The department list follows the unit.
 * filters: { role, unit, department } as strings; onChange gets the new object.
 */
export function PeopleFilters({ filters, onChange }) {
  const { me, catalog } = useSession();
  const ownUnit = me.is_super_admin ? null : me.user?.unit_id ?? null;
  const unitId = ownUnit ?? (filters.unit ? Number(filters.unit) : null);
  const departments = (catalog?.departments ?? []).filter((department) => department.is_active !== false && (unitId === null || department.unit_id === unitId));
  const units = (catalog?.units ?? []).filter((unit) => unit.is_active !== false);
  const unitLabel = (id) => units.find((unit) => unit.id === id)?.name ?? '';
  const active = Boolean(filters.role || filters.unit || filters.department);
  const set = (patch) => onChange({ ...filters, ...patch });

  return (
    <>
      <Select
        autoWidth
        className="input"
        aria-label="סינון לפי תפקיד"
        value={filters.role}
        onChange={(event) => set({ role: event.target.value })}
        all="כל התפקידים"
        options={ROLE_FILTERS.map((option) => ({ value: option.value, label: option.label ?? ROLE_NAME[option.value] }))}
      />
      {me.is_super_admin ? (
        <Select
          autoWidth
          className="input"
          aria-label="סינון לפי יחידה"
          value={filters.unit}
          onChange={(event) => set({ unit: event.target.value, department: '' })}
          all="כל היחידות"
          options={units.map((unit) => ({ value: unit.id, label: unit.name }))}
        />
      ) : null}
      <Select
        autoWidth
        className="input"
        aria-label="סינון לפי מחלקה"
        value={filters.department}
        onChange={(event) => set({ department: event.target.value })}
        all="כל המחלקות"
        options={departments.map((department) => ({ value: department.id, label: unitId === null ? `${department.name} · ${unitLabel(department.unit_id)}` : department.name }))}
      />
      {active ? <ClearFilters onClick={() => onChange(NO_FILTERS)} /> : null}
    </>
  );
}

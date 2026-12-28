'use client';

import Link from 'next/link';
import { Select } from '@/components/ui/Select';
import { useSearchParams } from 'next/navigation';

import { EmptyState } from '@/components/ui/Feedback';
import { PageHead } from '@/components/ui/PageHead';
import { ORG_LABEL } from '@/lib/nav';
import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { useSetSearchParams } from '@/lib/useSetSearchParams';
import { useSession } from '@/providers/SessionProvider';
import './settings.css';
import { DomainCard } from './DomainCard';
import { DomainsOpenTotal } from './DomainsOpenTotal';
import { unitDepartments } from '@/lib/departments';
import { domainTypeIds } from './domainTypes';

export function DomainsScreen() {
  const search = useSearchParams();
  const setParams = useSetSearchParams();
  const { me, catalog } = useSession();

  const requested = Number(search.get('unit'));
  const unitId = me.is_super_admin && catalog.units.some((unit) => unit.id === requested) ? requested : (me.user.unit_id ?? catalog.units[0]?.id ?? 0);
  const unit = catalog.units.find((row) => row.id === unitId) ?? null;

  const departments = me.is_super_admin && SHOW_DEPARTMENTS ? unitDepartments(catalog, unitId) : [];
  const requestedDepartment = Number(search.get('department'));
  const department = departments.find((row) => row.id === requestedDepartment) ?? null;
  const departmentId = department?.id ?? null;

  const typeIds = domainTypeIds(me, catalog, unit, department);

  const setUnit = (id) => setParams({ unit: String(id), department: null });
  const setDepartment = (id) => setParams({ department: id ? String(id) : null });

  if (!unitId) return <EmptyState title="לא נמצאה יחידה" />;

  return (
    <>
      <PageHead hideTitle title="תחומי שירות" />
      {typeIds.length > 0 || me.is_super_admin ? (
        <div className="st-domains-toolbar">
          {typeIds.length > 0 ? <DomainsOpenTotal unitId={unitId} departmentId={departmentId} typeIds={typeIds} /> : null}
          {me.is_super_admin ? (
            <>
              <label className="st-unit">
                יחידה
                <Select className="input" value={unitId} onChange={(event) => setUnit(Number(event.target.value))} options={catalog.units} optionLabel={(row) => row.name} />
              </label>
              {departments.length ? (
                <label className="st-unit">
                  מחלקה
                  <Select className="input" value={departmentId ?? ''} onChange={(event) => setDepartment(Number(event.target.value) || null)} all="כל היחידה" options={departments} optionLabel={(row) => row.name} />
                </label>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}
      {typeIds.length === 0 ? (
        me.is_super_admin ? (
          <EmptyState title={department ? 'למחלקה זו לא שויכו סוגי קריאות' : 'ליחידה זו לא שויכו סוגי קריאות'}>
            את סוגי הקריאות משייכים במסך <Link href="/manage/org">{ORG_LABEL}</Link>.
          </EmptyState>
        ) : (
          <EmptyState title="אין תחומים בניהולך" />
        )
      ) : (
        <div className="st-domains">
          {typeIds.map((id, index) => (
            <DomainCard key={`${unitId}-${departmentId ?? 'all'}-${id}`} unitId={unitId} departmentId={departmentId} bookingTypeId={id} index={index} />
          ))}
        </div>
      )}
    </>
  );
}

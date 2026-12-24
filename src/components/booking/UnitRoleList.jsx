'use client';

import { Chip } from '@/components/ui/Chips';
import { useSession } from '@/providers/SessionProvider';

/** Roles, highest first, each with its booking types (lib/userRoles). */
export function RoleList({ roles }) {
  const { typeName } = useSession();
  if (!roles.length) return <div className="small muted">ללא תפקיד</div>;
  return (
    <ul className="user-roles">
      {roles.map((role) => (
        <li key={role.label}>
          <b>{role.label}</b>
          {role.typeIds.length ? <span className="muted">{role.typeIds.map((id) => typeName(id)).join(', ')}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** The roles of each unit, as lib/userRoles `unitAccess` lists them. */
export function UnitRoleList({ units }) {
  const { unitName, typeName } = useSession();
  const limitedTypes = ({ typeIds }) => (typeIds ? `${typeIds.map((id) => typeName(id)).join(', ')}: ` : '');
  return (
    <ul className="unit-roles">
      {units.map((unit) => (
        <li key={unit.key}>
          <div className="unit-roles-head">
            <b>{unit.unitName ?? unitName(unit.unitId)}</b>
            {unit.own ? <Chip tone="acc">היחידה שלי</Chip> : null}
            {unit.separate ? <Chip title="תפקידים שניתנו ביחידה זו בנפרד מהתפקידים הרגילים שלך">ניתן בנפרד</Chip> : null}
          </div>
          {unit.department ? (
            <div className="small muted">
              {limitedTypes(unit.department)}
              {`מחלקה ${unit.department.name} בלבד`}
            </div>
          ) : null}
          {unit.noDepartment ? (
            <div className="small muted">
              {limitedTypes(unit.noDepartment)}
              לא הוגדרה לך מחלקה, ולכן מוצגות לך רק קריאות שאינן משויכות למחלקה
            </div>
          ) : null}
          <RoleList roles={unit.roles} />
        </li>
      ))}
    </ul>
  );
}

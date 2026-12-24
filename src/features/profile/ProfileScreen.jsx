'use client';

import { useState } from 'react';
import { Chip } from '@/components/ui/Chips';
import { EmptyState, Notice } from '@/components/ui/Feedback';
import { SearchField } from '@/components/ui/SearchField';
import { SideNav } from '@/components/ui/SideNav';
import { ROLE_NAME } from '@/lib/labels';
import { heldAbilities, ROLE_ABILITIES } from '@/lib/roleAbilities';
import { unitAccess } from '@/lib/userRoles';
import { useSession } from '@/providers/SessionProvider';
import { AbilityCards } from './AbilityCards';
import { laddersOf, SUPER_ADMIN_LADDERS } from './ladder';
import { ProfileAccess } from './ProfileAccess';
import { ProfileIdentity } from './ProfileIdentity';
import { RoleLadder } from './RoleLadder';
import { Superiors, UnitStaff } from './Superiors';

const SEARCH_FROM = 9;

function DepartmentLimit({ department }) {
  const { typeName } = useSession();
  if (!department) return null;
  const types = department.typeIds?.map((id) => typeName(id)).join(', ');
  return (
    <p className="profile-limit">
      <b>{types ? `${types}: מחלקה ${department.name} בלבד.` : `מחלקה ${department.name} בלבד.`}</b> קריאות של מחלקות אחרות אינן מוצגות.
    </p>
  );
}

/** One unit's roles. Roles given apart in the own unit, with a limit of their own, stand under their own heading. */
function UnitDetails({ grants }) {
  const { typeName } = useSession();
  const lists = grants.map((grant) => ({
    ...grant,
    abilities: heldAbilities(grant.permissions, { ownUnit: grant.own && !grant.separate })
      .map(({ typeIds, ...ability }) => ({ ...ability, types: typeIds.map((id) => ({ id, name: typeName(id) })) })),
  })).filter((grant) => grant.abilities.length);

  return (
    <>
      <RoleLadder ladders={laddersOf(grants.flatMap((grant) => grant.permissions ?? []))} />
      {lists.map((grant) => (
        <div key={grant.key}>
          {grant.separate ? <h3 className="profile-separate">תפקידים שניתנו לך בנפרד ביחידה זו</h3> : null}
          {grant.separate ? <DepartmentLimit department={grant.department} /> : null}
          <AbilityCards abilities={grant.abilities} />
        </div>
      ))}
      {lists.length ? <Superiors unitId={grants[0].unitId} /> : <EmptyState title="אין לך תפקיד ביחידה זו" />}
    </>
  );
}

function UnitPicker({ units, currentId, onSelect }) {
  const [search, setSearch] = useState('');
  const term = search.trim();
  const shown = term ? units.filter((unit) => unit.name.includes(term)) : units;
  return (
    <div className="profile-units">
      {units.length >= SEARCH_FROM ? <SearchField value={search} onChange={setSearch} placeholder="חיפוש יחידה" aria-label="חיפוש יחידה" /> : null}
      <div className="scroll-y">
        <SideNav
          label="יחידות"
          currentId={currentId}
          onSelect={onSelect}
          items={shown.map((unit) => ({ id: unit.id, label: unit.name, meta: unit.own ? <Chip tone="acc">היחידה שלי</Chip> : null }))}
        />
        {shown.length ? null : <p className="hint profile-no-units">לא נמצאה יחידה בשם הזה</p>}
      </div>
    </div>
  );
}

function UnitsAccess({ title }) {
  const { me, unitName } = useSession();
  const units = [];
  for (const grant of unitAccess(me)) {
    const known = units.find((unit) => unit.id === grant.unitId);
    if (known) known.grants.push(grant);
    else units.push({ id: grant.unitId, name: grant.unitName ?? unitName(grant.unitId), own: grant.own, grants: [grant] });
  }
  const [picked, setPicked] = useState(null);
  const unit = units.find((one) => one.id === picked) ?? units[0];
  return (
    <ProfileAccess
      title={title}
      hint={unit.name}
      note={<DepartmentLimit department={unit.grants.find((grant) => !grant.separate)?.department} />}
      contentKey={unit.id}
      picker={<UnitPicker units={units} currentId={unit.id} onSelect={setPicked} />}
    >
      <UnitDetails grants={unit.grants} />
    </ProfileAccess>
  );
}

/** The super admin's role is one for every unit: picking a unit changes only whose names are listed. */
function SuperAdminAccess({ title }) {
  const { me, catalog, typeName, unitName } = useSession();
  const ownId = me.user.unit_id;
  const units = catalog.units
    .map(({ id }) => ({ id, name: unitName(id), own: id === ownId }))
    .sort((a, b) => Number(b.own) - Number(a.own));
  const [picked, setPicked] = useState(null);
  const unit = units.find((one) => one.id === picked) ?? units[0];
  const types = (me.managed_booking_types ?? []).map((id) => ({ id, name: typeName(id) }));
  return (
    <ProfileAccess
      title={title}
      hint="כל היחידות וכל התחומים"
      picker={unit ? <UnitPicker units={units} currentId={unit.id} onSelect={setPicked} /> : null}
    >
      <RoleLadder ladders={SUPER_ADMIN_LADDERS} />
      <AbilityCards abilities={[{ key: 'super_admin', label: ROLE_NAME.super_admin, text: ROLE_ABILITIES.super_admin.text, types }]} />
      {unit ? <UnitStaff unitId={unit.id} unitName={unit.name} /> : null}
    </ProfileAccess>
  );
}

export function ProfileScreen() {
  const { me, unitName } = useSession();
  const { user } = me;
  const viewing = Boolean(me.view_as);
  const title = viewing ? 'ההרשאות של התפקיד המוצג' : 'ההרשאות שלי';

  return (
    <div className="profile">
      {viewing ? <Notice>ההרשאות הן של התפקיד המוצג. הפרטים האישיים הם שלך.</Notice> : null}
      <ProfileIdentity
        name={user.full_name ?? user.personal_number}
        details={[
          ['מספר אישי', user.personal_number],
          ['תעודת זהות', user.personal_id],
          ['יחידה', user.unit_name ?? unitName(user.unit_id)],
          ['מחלקה', user.department_name],
        ]}
      />
      {me.is_super_admin ? <SuperAdminAccess title={title} /> : <UnitsAccess title={title} />}
    </div>
  );
}

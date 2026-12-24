'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { peopleApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { givesRolesElsewhere, permissionsIn } from '@/lib/unitPermissions';
import { useSession } from '@/providers/SessionProvider';
import { buildMatrix, callerFrom, controlOfficerTypesOf, departmentRequiredRoles } from './permissions';
import { usePerson } from './queries';
import { buildUnitMatrix, otherUnitChoices, separateOwnRoles } from './unitRoles';

/**
 * Everything the permissions dialog shows for one unit, in one shape; `unitId` null is the user's own unit. It alone
 * knows that the own unit is read from the approver / admin matrices and any other unit from the unit-roles API
 * (a super admin, or a commander of another unit, who gets there only what they command); saveUnitPermissions is its counterpart for saving.
 */
export function useUnitPermissions({ target, unitId }) {
  const { me, catalog } = useSession();
  const { uuid } = target;
  const superAdmin = me.is_super_admin;
  const picksUnit = superAdmin || (givesRolesElsewhere(me, target.unitId) && uuid !== me.user.uuid);
  const own = unitId === null;
  // what the caller commands counts in the unit of the person: a command in one unit gives nothing in another
  const caller = useMemo(() => callerFrom(target.unitId == null || target.unitId === me.user.unit_id ? me : { ...me, permissions: permissionsIn(me, [target.unitId]) }), [me, target.unitId]);

  const fresh = { staleTime: 0, gcTime: 0 };
  const person = usePerson(target);
  const approver = useQuery({ queryKey: keys.permissions('approver', uuid), queryFn: ({ signal }) => peopleApi.approverPermissions(uuid, signal), ...fresh });
  const admin = useQuery({ queryKey: keys.permissions('admin', uuid), queryFn: ({ signal }) => peopleApi.adminPermissions(uuid, signal), enabled: superAdmin, ...fresh });
  const options = useQuery({ queryKey: keys.permissions('unit-role-options', 'all'), queryFn: ({ signal }) => peopleApi.unitRoleOptions(signal), enabled: picksUnit, ...fresh });
  const held = useQuery({ queryKey: keys.permissions('unit-roles', uuid), queryFn: ({ signal }) => peopleApi.unitRoles(uuid, signal), enabled: picksUnit, ...fresh });

  const personData = person.data ?? null;
  const ownUser = approver.data?.user ?? admin.data?.user ?? null;
  const ownUnitId = personData?.unit_id ?? ownUser?.unit_id ?? held.data?.user?.unit_id ?? null;

  const choices = useMemo(
    () => (options.data && held.data ? otherUnitChoices(options.data.units, held.data.units, ownUnitId, catalog.units) : null),
    [options.data, held.data, ownUnitId, catalog.units],
  );
  const unit = choices?.find((choice) => choice.id === unitId) ?? null;
  // the roles the unit-roles API holds here: all of another unit's roles, or the ones given apart in the own unit
  const placement = own ? separateOwnRoles(held.data?.units) : (held.data?.units.find((entry) => entry.unit_id === unitId) ?? null);

  const ownMatrix = useMemo(() => {
    if (!personData || !approver.data || (superAdmin && !admin.data)) return null;
    return buildMatrix({
      approver: approver.data,
      admin: admin.data,
      permissionNames: personData.permissions.map((permission) => permission.name),
      caller,
      targetUuid: uuid,
      controlOfficerTypes: controlOfficerTypesOf(catalog),
    });
  }, [personData, approver.data, admin.data, superAdmin, caller, uuid, catalog]);
  const unitMatrix = useMemo(() => (!own && unit && options.data ? buildUnitMatrix(unit.booking_types ?? options.data.booking_types, placement) : null), [own, unit, options.data, placement]);

  const queries = own ? [person, approver, ...(superAdmin ? [admin] : [])] : [options, held];
  const error = queries.find((query) => query.error)?.error ?? null;
  const officerRoles = useMemo(
    () => (own ? departmentRequiredRoles(approver.data) : new Set(options.data?.department_required_roles)),
    [own, approver.data, options.data],
  );

  return {
    own,
    picksUnit,
    person: personData,
    choices,
    choicesError: options.error ?? held.error,
    retryChoices: () => void Promise.all([options.refetch(), held.refetch()]),
    unit,
    ownUnitId,
    ownDepartmentId: personData?.department_id ?? ownUser?.department_id ?? null,
    placement,
    matrix: own ? ownMatrix : unitMatrix,
    officerRoles,
    error,
    loading: !error && queries.some((query) => query.isPending),
    reload: () => Promise.all([...queries, ...(own && picksUnit ? [held] : [])].map((query) => query.refetch())),
  };
}

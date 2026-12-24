'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { UNIT_NOT_CREATED_ROLES, UnitNotCreatedHint } from '@/features/org/UnitNotCreatedHint';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorNotice, FormError, Loading, Notice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { toApiError } from '@/lib/api/client';
import { peopleApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { isMobilePhone, isMobileSyncedType, MOBILE_GRANT_WARNING } from '@/lib/mobileSync';
import { useSession } from '@/providers/SessionProvider';
import { useConfirm, useToast } from '@/providers/UiProvider';
import { DepartmentField } from './DepartmentField';
import { PermissionChanges } from './PermissionChanges';
import { cellKey, DEPARTMENT_REQUIRED, pendingChanges, reasonError } from './permissions';
import { PermissionsCards } from './PermissionsPicker';
import { invalidatePeople } from './queries';
import { markSaved, settlePending } from './recentlySaved';
import { buildUnitMatrix, chosenRoles, INVALID_GRANT, otherUnitChoices, ROLES_REQUIRED } from './unitRoles';
import { useMatrixFit } from './useMatrixFit';

const OWN = 'own';

/** The state of the unit picked in the permissions dialog; `unitId` null is the user's own unit. Super admin only. */
export function useOtherUnitRoles({ target, onClose, ownUnitId }) {
  const client = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { me } = useSession();

  const options = useQuery({
    queryKey: keys.permissions('unit-role-options', 'all'),
    queryFn: ({ signal }) => peopleApi.unitRoleOptions(signal),
    enabled: me.is_super_admin,
    staleTime: 0,
    gcTime: 0,
  });
  const held = useQuery({
    queryKey: keys.permissions('unit-roles', target.uuid),
    queryFn: ({ signal }) => peopleApi.unitRoles(target.uuid, signal),
    enabled: me.is_super_admin,
    staleTime: 0,
    gcTime: 0,
  });

  const [unitId, setUnitId] = useState(null);
  const [edits, setEdits] = useState({});
  const [department, setDepartment] = useState(undefined);
  const [reason, setReason] = useState('');
  const [reasonProblem, setReasonProblem] = useState('');
  const [formError, setFormError] = useState('');
  const [removeAsked, setRemoveAsked] = useState(false);

  function select(next) {
    setUnitId(next);
    setEdits({});
    setDepartment(undefined);
    setReason('');
    setReasonProblem('');
    setFormError('');
    setRemoveAsked(false);
  }

  const ownId = ownUnitId ?? held.data?.user?.unit_id ?? null;
  const choices = useMemo(
    () => (options.data && held.data ? otherUnitChoices(options.data.units, held.data.units, ownId) : null),
    [options.data, held.data, ownId],
  );
  const unit = choices?.find((choice) => choice.id === unitId) ?? null;
  const placement = held.data?.units.find((entry) => entry.unit_id === unitId) ?? null;
  const matrix = useMemo(
    () => (unitId !== null && options.data && held.data ? buildUnitMatrix(options.data.booking_types, placement) : null),
    [unitId, options.data, held.data, placement],
  );

  const changes = matrix ? pendingChanges(matrix, edits) : [];
  const changed = new Set(changes.map((change) => cellKey(change.role, change.bookingTypeId)));
  const chosen = matrix ? chosenRoles(matrix, edits) : { roles: [], invalid: false };
  const officer = chosen.roles.some(({ role }) => options.data?.department_required_roles.includes(role));
  const departments = unit?.departments ?? [];
  const savedDepartment = departments.some((entry) => entry.id === placement?.department_id) ? placement.department_id : null;
  const departmentId = department === undefined ? savedDepartment : department;
  const departmentChanged = officer && departmentId !== savedDepartment;
  const count = changes.length + (departmentChanged ? 1 : 0);

  const mutation = useMutation({
    mutationFn: async ({ remove, body }) => {
      try {
        if (remove) return await peopleApi.removeUnitRoles(target.uuid, unitId, body.reason);
        if (placement) return await peopleApi.updateUnitRoles(target.uuid, unitId, body);
        return await peopleApi.addUnitRoles(target.uuid, { unit_id: unitId, ...body });
      } catch (e) {
        throw toApiError(e, 'השמירה נכשלה.');
      }
    },
    onSuccess: async (saved) => {
      toast(saved?.message ?? 'ההרשאות עודכנו ונרשמו בהיסטוריית השינויים.', 'ok');
      markSaved(target.uuid);
      onClose();
      const own = target.uuid === me.user.uuid ? client.invalidateQueries({ queryKey: keys.me }) : Promise.resolve();
      try {
        await Promise.all([invalidatePeople(client), own]);
      } finally {
        settlePending(target.uuid);
      }
    },
    onError: async (e) => {
      // 409 / 404: the roles in this unit changed meanwhile
      if (e.stale || e.status === 404) {
        toast(e.message, 'bad');
        await Promise.all([options.refetch(), held.refetch()]);
        return;
      }
      setFormError(e.message);
    },
  });

  const ready = Boolean(matrix && unit);

  function validReason() {
    const problem = reasonError(reason, true);
    setReasonProblem(problem ?? '');
    return !problem;
  }

  function submit() {
    if (!ready || mutation.isPending) return;
    setFormError('');
    if (count === 0) return setFormError('לא בוצע שינוי.');
    if (chosen.invalid) return setFormError(INVALID_GRANT);
    if (!chosen.roles.length) return setFormError(ROLES_REQUIRED);
    if (officer && departmentId === null) return setFormError(DEPARTMENT_REQUIRED);
    if (!validReason()) return undefined;
    return mutation.mutate({ body: { department_id: officer ? departmentId : savedDepartment, roles: chosen.roles, reason: reason.trim() } });
  }

  async function remove() {
    setFormError('');
    setRemoveAsked(true);
    if (!validReason()) return;
    const ok = await confirm({
      title: 'להסיר את כל התפקידים ביחידה זו?',
      body: `כל התפקידים של המשתמש ביחידה ${unit.name} יוסרו.`,
      confirmLabel: 'הסרה',
      tone: 'danger',
    });
    if (ok) mutation.mutate({ remove: true, body: { reason: reason.trim() } });
  }

  const loadError = options.error ?? held.error;

  return {
    enabled: me.is_super_admin,
    choices,
    loadError,
    retry: () => void Promise.all([options.refetch(), held.refetch()]),
    unitId,
    select,
    unit,
    placement,
    matrix,
    edits,
    changed,
    count,
    officer,
    departments,
    departmentId,
    setDepartment: (value) => {
      setDepartment(Number(value));
      setFormError('');
    },
    setRole: (row, role) => {
      setEdits((current) => {
        const updated = { ...current };
        for (const other of Object.keys(row.cells)) updated[cellKey(other, row.bookingTypeId)] = other === role;
        return updated;
      });
      setFormError('');
    },
    reason,
    reasonProblem,
    setReason: (value) => {
      setReason(value);
      setReasonProblem('');
    },
    removeAsked,
    remove: () => void remove(),
    formError,
    busy: mutation.isPending,
    ready,
    dirty: count > 0 || reason.trim() !== '',
    submit,
  };
}

/** The unit list at the top of the dialog. `onLeave(then)` asks before unsaved changes are lost. */
export function UnitPicker({ other, ownUnitLabel, disabled, onSelect, onLeave }) {
  const router = useRouter();
  if (!other.enabled) return null;
  // on screen from the first frame (and staying, even when the other units can't be listed), so nothing moves in later
  const items = [{ id: OWN, name: ownUnitLabel, in_system: true, own: true }, ...(other.choices ?? [])];
  const failed = other.loadError && !other.choices && other.loadError.status !== 403;
  const create = (href, event) => {
    event.currentTarget.closest('[popover]')?.hidePopover();
    void onLeave(() => router.push(href));
  };
  return (
    <div className="ppl-unit-pick">
      <Field label="יחידה">
        <SearchSelect
          value={other.unitId ?? OWN}
          disabled={disabled || !other.choices}
          options={items}
          optionValue={(item) => item.id}
          optionLabel={(item) => (item.own ? `${item.name} (היחידה של המשתמש)` : item.holds ? `${item.name} · יש תפקידים` : item.name)}
          optionDisabled={(item) => !item.in_system && !item.holds}
          optionHint={(item) => <UnitNotCreatedHint vaticanId={item.vatican_id} onCreate={create} text={UNIT_NOT_CREATED_ROLES} />}
          onChange={(value) => onSelect(value === OWN ? null : Number(value))}
        />
      </Field>
      {failed ? <ErrorNotice error={other.loadError} onRetry={other.retry} title="לא ניתן לטעון את היחידות הנוספות." /> : null}
    </div>
  );
}

/** The roles of the picked unit: the same cards as the own unit, its department when a role needs one, and removal. */
export function OtherUnitRoles({ other, person }) {
  const { typeName } = useSession();
  const { matrix, unit, busy } = other;
  const matrixWrap = useMatrixFit(Boolean(matrix));
  if (other.loadError) return <ErrorNotice error={other.loadError} onRetry={other.retry} title="לא ניתן לטעון את ההרשאות." />;
  if (!matrix || !unit) return <Loading rows={5} />;
  const mobileGap = !isMobilePhone(person?.phone) && matrix.rows.some((row) => isMobileSyncedType(row.bookingTypeId) && Object.keys(row.cells).some((role) => other.changed.has(cellKey(role, row.bookingTypeId)) && other.edits[cellKey(role, row.bookingTypeId)]));

  return (
    <>
      {matrix.rows.length ? (
        <div ref={matrixWrap} className="ppl-matrix-wrap pp-wrap">
          <PermissionsCards matrix={matrix} edits={other.edits} busy={busy} changed={other.changed} onSetRole={other.setRole} typeName={typeName} />
        </div>
      ) : (
        <EmptyState title="אין תחומים לשיבוץ">אין תחומים שניתן לשבץ בהם את המשתמש הזה.</EmptyState>
      )}

      {other.officer ? (
        <DepartmentField
          label={'מחלקה (חובה לרמ"ד תו"ב)'}
          value={other.departmentId ?? ''}
          chosen={other.departmentId}
          departments={other.departments}
          options={other.departments}
          officer
          disabled={busy}
          onChange={other.setDepartment}
        />
      ) : null}

      {other.placement ? (
        <div>
          <Button size="sm" variant="danger" disabled={busy} onClick={other.remove}>הסרת כל התפקידים ביחידה זו</Button>
        </div>
      ) : null}

      <PermissionChanges count={other.count} asked={other.removeAsked} reason={other.reason} problem={other.reasonProblem} disabled={busy} onReason={other.setReason} />

      {mobileGap ? <Notice tone="warn">{MOBILE_GRANT_WARNING}</Notice> : null}
      <FormError>{other.formError}</FormError>
    </>
  );
}

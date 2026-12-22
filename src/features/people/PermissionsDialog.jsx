'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { awaitsExport, PendingExportTag } from '@/components/ui/PendingExportTag';
import { EmptyState, ErrorNotice, fieldErrors, FormError, Loading, Notice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog, useDiscardGuard } from '@/components/ui/FormDialog';
import { ApiError } from '@/lib/api/client';
import { peopleApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { isMobilePhone, isMobileSyncedType, MOBILE_GRANT_WARNING } from '@/lib/mobileSync';
import { useSession } from '@/providers/SessionProvider';
import { useToast } from '@/providers/UiProvider';
import {
  adminAssignments,
  approverAssignments,
  buildMatrix,
  callerFrom,
  cellKey,
  controlOfficerTypesOf,
  departmentRequiredRoles,
  OFFICER_HELD_BLOCKED,
  OFFICER_HELD_BLOCKED_FOR_ADMIN,
  officerDepartmentBlock,
  officerHeldAfterSave,
  pendingChanges,
  reasonError,
  REASON_MAX,
  REQUESTER,
} from './permissions';
import { invalidatePeople, usePerson } from './queries';
import { PermissionsCards } from './PermissionsPicker';
import { SAVED_PART_LABEL } from './constants';
import { Reveal } from '@/components/ui/Reveal';
import { markSaved, settlePending } from './recentlySaved';
import { SaveFailure, savePermissionsPlan, successMessage } from './savePermissions';
import { useMatrixFit } from './useMatrixFit';
import { catalogDepartmentsOf } from './departmentOptions';
import { UnitRolesSection } from './UnitRolesSection';
import { buildUnitEntries, departmentRequiredRolesOf, pickRole, unitChoices, unitProblem, unitSteps } from './unitRoles';

const NO_ROLES = new Set();
const NO_DRAFTS = {};

export function PermissionsDialog({ target, onClose, onOpenDetails }) {
  const client = useQueryClient();
  const toast = useToast();
  const { me, catalog, typeName, unitName } = useSession();
  const caller = useMemo(() => callerFrom(me), [me]);
  const ids = useId();

  const person = usePerson(target);
  const approver = useQuery({
    queryKey: keys.permissions('approver', target.uuid),
    queryFn: ({ signal }) => peopleApi.approverPermissions(target.uuid, signal),
    staleTime: 0,
    gcTime: 0,
  });
  const admin = useQuery({
    queryKey: keys.permissions('admin', target.uuid),
    queryFn: ({ signal }) => peopleApi.adminPermissions(target.uuid, signal),
    enabled: me.is_super_admin,
    staleTime: 0,
    gcTime: 0,
  });

  // Roles in units other than the person's own: the super admin's alone. A failure here never blocks the own unit's matrix.
  const unitRoles = useQuery({
    queryKey: keys.permissions('unit-roles', target.uuid),
    queryFn: ({ signal }) => peopleApi.unitRoles(target.uuid, signal),
    enabled: me.is_super_admin,
    staleTime: 0,
    gcTime: 0,
  });
  const unitOptions = useQuery({
    queryKey: keys.unitRoleOptions,
    queryFn: ({ signal }) => peopleApi.unitRoleOptions(signal),
    enabled: me.is_super_admin,
    staleTime: 5 * 60_000,
  });
  const [unitDrafts, setUnitDrafts] = useState(NO_DRAFTS);

  const [edits, setEdits] = useState({});
  const [reason, setReason] = useState('');
  const [reasonProblem, setReasonProblem] = useState('');
  const [formError, setFormError] = useState('');
  const [alreadySaved, setAlreadySaved] = useState('');

  const personData = person.data ?? null;
  const loadError = person.error ?? approver.error ?? admin.error;
  const loading = !loadError && (person.isPending || approver.isPending || (me.is_super_admin && admin.isPending));

  const matrix = useMemo(() => {
    if (!personData || !approver.data || (me.is_super_admin && !admin.data)) return null;
    return buildMatrix({
      approver: approver.data,
      admin: admin.data,
      permissionNames: personData.permissions.map((permission) => permission.name),
      caller,
      targetUuid: target.uuid,
      controlOfficerTypes: controlOfficerTypesOf(catalog),
    });
  }, [personData, approver.data, admin.data, me.is_super_admin, caller, target.uuid, catalog]);

  const changes = matrix ? pendingChanges(matrix, edits) : [];
  const changed = new Set(changes.map((change) => cellKey(change.role, change.bookingTypeId)));
  const mobileGap = !isMobilePhone(personData?.phone) && changes.some((change) => change.to && isMobileSyncedType(change.bookingTypeId));

  const units = useMemo(
    () => (me.is_super_admin && unitRoles.data && unitOptions.data ? buildUnitEntries({ data: unitRoles.data, options: unitOptions.data, drafts: unitDrafts }) : []),
    [me.is_super_admin, unitRoles.data, unitOptions.data, unitDrafts],
  );
  const unitChangeCount = units.reduce((count, unit) => count + unit.changes.length, 0);
  const departmentRequired = useMemo(() => departmentRequiredRolesOf(unitOptions.data), [unitOptions.data]);
  const ownUnitId = unitRoles.data?.user?.unit_id ?? personData?.unit_id ?? null;
  const choices = useMemo(() => unitChoices(unitOptions.data, ownUnitId, units.map((unit) => unit.unitId)), [unitOptions.data, ownUnitId, units]);
  const changeCount = changes.length + unitChangeCount;

  const updateUnit = (unitId, update) => {
    setUnitDrafts((current) => ({ ...current, [unitId]: update(current[unitId] ?? {}) }));
    setFormError('');
  };
  const addUnit = (unitId) => {
    if (!Number.isFinite(unitId) || units.some((unit) => unit.unitId === unitId)) return;
    updateUnit(unitId, () => ({ added: true, edits: {}, departmentId: null }));
  };
  const setUnitDepartment = (unitId, departmentId) => updateUnit(unitId, (draft) => ({ ...draft, departmentId }));
  const setUnitRole = (unitId, row, role) => {
    if (role !== null && departmentRequired.has(role) && !row.cells[role]?.value && units.find((unit) => unit.unitId === unitId)?.departmentId == null) return;
    updateUnit(unitId, (draft) => ({ ...draft, edits: pickRole(draft.edits ?? {}, row, role) }));
  };
  const removeUnit = (unitId) => {
    const unit = units.find((candidate) => candidate.unitId === unitId);
    if (unit?.isNew) {
      setUnitDrafts((current) => {
        const { [unitId]: _dropped, ...rest } = current;
        return rest;
      });
      return;
    }
    updateUnit(unitId, (draft) => ({ ...draft, removed: true }));
  };
  const restoreUnit = (unitId) => updateUnit(unitId, (draft) => ({ ...draft, removed: false }));

  const approverUser = approver.data?.user ?? null;
  const adminUser = admin.data?.user ?? null;
  const currentUnitId = personData?.unit_id ?? approverUser?.unit_id ?? adminUser?.unit_id ?? null;
  const currentDepartment = personData?.department_id ?? approverUser?.department_id ?? adminUser?.department_id ?? null;

  // a new רמ"ד תו"ב grant needs a shared department, which the super admin sets in פרטי משתמש, never here
  const officerRoles = useMemo(() => departmentRequiredRoles(approver.data), [approver.data]);
  const officerBlock = officerDepartmentBlock({ departmentId: currentDepartment, departments: catalogDepartmentsOf(catalog, currentUnitId), superAdmin: me.is_super_admin });
  const heldBlocked = me.is_super_admin ? OFFICER_HELD_BLOCKED : OFFICER_HELD_BLOCKED_FOR_ADMIN;
  const blockedRoles = officerBlock ? officerRoles : NO_ROLES;
  const hasOfficerCell = Boolean(matrix?.rows.some((row) => [...officerRoles].some((role) => row.cells[role])));
  // a held officer role without a valid department makes the backend refuse any save until it is revoked
  const holdsOfficer = Boolean(officerBlock && matrix && officerHeldAfterSave(matrix, {}, officerRoles));
  const officerStillOn = Boolean(officerBlock && matrix && officerHeldAfterSave(matrix, edits, officerRoles));
  const setRole = (row, role) => {
    if (role !== null && blockedRoles.has(role) && !row.cells[role]?.value) return;
    setEdits((current) => {
      const updated = { ...current };
      for (const [other, cell] of Object.entries(row.cells)) {
        if (other !== REQUESTER && cell.lock === null) updated[cellKey(other, row.bookingTypeId)] = other === role;
      }
      return updated;
    });
    setFormError('');
  };
  const setRequester = (row, value) => {
    setEdits((current) => ({ ...current, [cellKey(REQUESTER, row.bookingTypeId)]: value }));
    setFormError('');
  };

  async function reload() {
    await Promise.all([
      person.refetch(),
      approver.refetch(),
      me.is_super_admin ? admin.refetch() : Promise.resolve(),
      me.is_super_admin ? unitRoles.refetch() : Promise.resolve(),
    ]);
  }

  const mutation = useMutation({
    mutationFn: (plan) => savePermissionsPlan(target.uuid, plan),
    onSuccess: async () => {
      toast(successMessage(), 'ok');
      markSaved(target.uuid);
      onClose();
      const own = target.uuid === me.user.uuid ? client.invalidateQueries({ queryKey: keys.me }) : Promise.resolve();
      try {
        await Promise.all([invalidatePeople(client), own]);
      } finally {
        // the refetch is over (new rows, no change, or an error): the row's spinner may go
        settlePending(target.uuid);
      }
    },
    onError: async (e) => {
      const failure = e instanceof SaveFailure ? e : new SaveFailure(new ApiError(0, 'השמירה נכשלה.'), []);
      const { apiError, saved } = failure;

      if (saved.length) {
        setAlreadySaved(`כבר נשמרו: ${saved.map((part) => SAVED_PART_LABEL[part]).join(', ')}.`);
        const own = target.uuid === me.user.uuid ? client.invalidateQueries({ queryKey: keys.me }) : Promise.resolve();
        await Promise.all([invalidatePeople(client), own, reload()]);
      }

      if (apiError.stale) {
        toast(apiError.message, 'bad');
        await reload();
        return;
      }
      setFormError(apiError.message);
    },
  });

  function submit() {
    if (!matrix || loadError || loading || mutation.isPending) return;
    setFormError('');
    setAlreadySaved('');
    const permissionsChange = changeCount > 0;
    const problem = reasonError(reason, permissionsChange);
    setReasonProblem(problem ?? '');
    if (!permissionsChange) {
      setFormError('לא בוצע שינוי.');
      return;
    }
    // the own unit's save is refused while it holds a רמ"ד תו"ב role without a valid department; the other units are not
    if (officerStillOn && changes.length > 0) {
      setFormError(heldBlocked);
      return;
    }
    const unitError = units.map((unit) => unitProblem(unit, departmentRequired)).find(Boolean);
    if (unitError) {
      setFormError(unitError);
      return;
    }
    if (problem) return;
    mutation.mutate({
      approver: approverAssignments(matrix, edits),
      admin: adminAssignments(matrix, edits),
      units: unitSteps(units, reason),
      reason: reason.trim() || null,
    });
  }

  const displayName = target.name ?? personData?.name ?? 'משתמש ללא שם';
  const unitLabel = personData ? (personData.unit_name ?? unitName(personData.unit_id)) : '';
  const ownRowClosed = !me.is_super_admin && target.uuid === me.user.uuid;
  const busy = mutation.isPending;
  const { a11y: reasonA11y, error: reasonFieldError } = fieldErrors(ids, { reason: reasonProblem });

  const matrixWrap = useMatrixFit(Boolean(matrix));
  const dirty = changeCount > 0 || reason.trim() !== '';
  const leaveFor = useDiscardGuard({ dirty, busy });

  return (
    <FormDialog
      dirty={dirty}
      title={`הרשאות: ${displayName}`}
      wide
      onClose={onClose}
      busy={busy}
      submitDisabled={!matrix || Boolean(loadError) || loading}
      onSubmit={submit}
    >
      {loadError ? (
        <ErrorNotice error={loadError} onRetry={() => void reload()} title="לא ניתן לטעון את ההרשאות." />
      ) : loading ? (
        <Loading rows={5} />
      ) : !personData ? (
        <Notice tone="bad">לא ניתן למצוא את פרטי המשתמש. ייתכן שהוא הוסר או שאינו שייך ליחידה שלך.</Notice>
      ) : matrix ? (
        <>
          <div className="ppl-head">
            <div className="who">
              <b>{unitLabel}</b>
              {awaitsExport(personData.is_exported_role) ? <PendingExportTag /> : null}
              <span>
                {personData.personal_number ? (
                  <>
                    מספר אישי <bdi>{personData.personal_number}</bdi>
                  </>
                ) : null}
                {personData.personal_number && personData.personal_id ? ' · ' : null}
                {personData.personal_id ? (
                  <>
                    ת״ז <bdi>{personData.personal_id}</bdi>
                  </>
                ) : null}
              </span>
            </div>
          </div>

          {officerBlock && hasOfficerCell ? (
            <Notice tone="warn">
              {holdsOfficer ? heldBlocked : officerBlock}{' '}
              {onOpenDetails && me.is_super_admin ? (
                <Button size="sm" disabled={busy} onClick={() => void leaveFor(onOpenDetails)}>
                  לפרטי משתמש
                </Button>
              ) : null}
            </Notice>
          ) : null}

          {ownRowClosed ? <Notice tone="warn">לא ניתן לשנות את ההרשאות של עצמך.</Notice> : null}

          {matrix.rows.length ? (
            <div ref={matrixWrap} className="ppl-matrix-wrap pp-wrap">
              <PermissionsCards matrix={matrix} edits={edits} busy={busy} changed={changed} onSetRole={setRole} onSetRequester={setRequester} typeName={typeName} blockedRoles={blockedRoles} blockedReason={officerBlock} />
            </div>
          ) : (
            <EmptyState title="אין תחומים לשיבוץ">אין תחומים שניתן לשבץ בהם את המשתמש הזה.</EmptyState>
          )}

          {me.is_super_admin ? (
            <UnitRolesSection
              units={units}
              choices={choices}
              loading={unitRoles.isPending || unitOptions.isPending}
              error={unitRoles.error ?? unitOptions.error}
              onRetry={() => void Promise.all([unitRoles.refetch(), unitOptions.refetch()])}
              busy={busy}
              typeName={typeName}
              departmentRequired={departmentRequired}
              onAdd={addUnit}
              onDepartment={setUnitDepartment}
              onSetRole={setUnitRole}
              onRemove={removeUnit}
              onRestore={restoreUnit}
            />
          ) : null}

          <p className={`ppl-summary${changeCount ? ' has' : ''}`} role="status">
            {changeCount ? `${changeCount} שינויים ממתינים לשמירה.` : 'לא סומנו שינויים.'}
          </p>

          <Reveal open={changeCount > 0} className="ppl-reason-reveal" innerClassName="ppl-reason">
            <Field label="סיבת שינוי ההרשאות (חובה כשמשנים הרשאות)">
            <input
              className="input"
              value={reason}
              maxLength={REASON_MAX}
              placeholder='לדוגמה: מינוי למש"ק תחום המזון'
              aria-required="true"
              {...reasonA11y('reason')}
              disabled={busy}
              onChange={(event) => {
                setReason(event.target.value);
                if (reasonProblem) setReasonProblem('');
              }}
            />
            </Field>
            {reasonFieldError('reason')}
          </Reveal>

          {mobileGap ? <Notice tone="warn">{MOBILE_GRANT_WARNING}</Notice> : null}
          {alreadySaved ? <Notice tone="warn">{alreadySaved}</Notice> : null}
          <FormError>{formError}</FormError>
        </>
      ) : null}
    </FormDialog>
  );
}

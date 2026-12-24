'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, useRef } from 'react';
import { awaitsExport, PendingExportTag } from '@/components/ui/PendingExportTag';
import { EmptyState, ErrorNotice, FormError, Loading, Notice } from '@/components/ui/Feedback';
import { FadeIn } from '@/components/ui/FadeIn';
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
  needsDepartment,
  pendingChanges,
  reasonError,
  REQUESTER,
} from './permissions';
import { invalidatePeople, usePerson } from './queries';
import { PermissionsCards } from './PermissionsPicker';
import { SAVED_PART_LABEL } from './constants';
import { PermissionChanges } from './PermissionChanges';
import { OtherUnitRoles, UnitPicker, useOtherUnitRoles } from './OtherUnitRoles';
import { SaveFailure, savePermissionsPlan, successMessage } from './savePermissions';
import { useMatrixFit } from './useMatrixFit';
import { markSaved, settlePending } from './recentlySaved';
import { officerDepartmentProblem } from './userDepartment';

export function PermissionsDialog({ target, onClose }) {
  const client = useQueryClient();
  const toast = useToast();
  const { me, catalog, typeName, unitName } = useSession();
  const caller = useMemo(() => callerFrom(me), [me]);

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

  const [edits, setEdits] = useState({});
  const setRole = (row, role) => {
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
  const [reason, setReason] = useState('');
  const [reasonProblem, setReasonProblem] = useState('');
  const [formError, setFormError] = useState('');
  const [alreadySaved, setAlreadySaved] = useState('');

  const other = useOtherUnitRoles({ target, onClose, ownUnitId: person.data?.unit_id ?? null });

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

  const approverUser = approver.data?.user ?? null;
  const adminUser = admin.data?.user ?? null;

  const currentUnitId = personData?.unit_id ?? approverUser?.unit_id ?? adminUser?.unit_id ?? null;
  const currentDepartment = personData?.department_id ?? approverUser?.department_id ?? adminUser?.department_id ?? null;

  const requiredRoles = useMemo(() => departmentRequiredRoles(approver.data), [approver.data]);
  const officerAfterSave = matrix ? needsDepartment(matrix, edits, requiredRoles) : false;

  async function reload() {
    await Promise.all([person.refetch(), approver.refetch(), me.is_super_admin ? admin.refetch() : Promise.resolve()]);
  }

  const mutation = useMutation({
    mutationFn: (plan) => savePermissionsPlan(target.uuid, plan),
    onSuccess: async (saved) => {
      toast(successMessage(saved), 'ok');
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
    const permissionsChange = changes.length > 0;
    const problem = reasonError(reason, permissionsChange);
    setReasonProblem(problem ?? '');
    if (!permissionsChange) {
      setFormError('לא בוצע שינוי.');
      return;
    }
    const departmentProblem = officerAfterSave
      ? officerDepartmentProblem({ unitId: currentUnitId, departmentId: currentDepartment, catalog, superAdmin: me.is_super_admin })
      : null;
    if (departmentProblem) {
      setFormError(departmentProblem);
      return;
    }
    if (problem) return;
    mutation.mutate({
      approver: approverAssignments(matrix, edits),
      admin: adminAssignments(matrix, edits),
      reason: reason.trim() || null,
    });
  }

  const displayName = target.name ?? personData?.name ?? 'משתמש ללא שם';
  const unitLabel = personData ? (personData.unit_name ?? unitName(personData.unit_id)) : '';
  const ownRowClosed = !me.is_super_admin && target.uuid === me.user.uuid;
  const busy = mutation.isPending;
  const ownDirty = changes.length > 0 || reason.trim() !== '';
  const elsewhere = other.unitId !== null;
  const guard = useDiscardGuard({ dirty: elsewhere ? other.dirty : ownDirty, busy: busy || other.busy });
  const leave = (then) =>
    guard(then, { title: 'לעבור בלי לשמור?', confirmLabel: 'מעבר בלי שמירה' });

  // while the picked unit loads, the area keeps the height it had, so the window does not collapse and grow back
  const body = useRef(null);
  const [heldHeight, setHeldHeight] = useState(0);
  const bodyReady = elsewhere ? Boolean(other.matrix) || Boolean(other.loadError) : !loading;

  function switchUnit(unitId) {
    if (unitId === other.unitId) return;
    void leave(() => {
      setHeldHeight(body.current?.offsetHeight ?? 0);
      setEdits({});
      setReason('');
      setReasonProblem('');
      setFormError('');
      other.select(unitId);
    });
  }

  const matrixWrap = useMatrixFit(Boolean(matrix) && !elsewhere);

  return (
    <FormDialog
      dirty={elsewhere ? other.dirty : ownDirty}
      title={`הרשאות: ${displayName}`}
      wide
      onClose={onClose}
      busy={busy || other.busy}
      submitDisabled={elsewhere ? !other.ready : !matrix || Boolean(loadError) || loading}
      onSubmit={elsewhere ? other.submit : submit}
    >
      <div className="ppl-unitbar">
        <div className="who">
          {other.enabled ? null : <b>{unitLabel}</b>}
          <span>
            {personData?.personal_number ? (
              <>
                מספר אישי <bdi>{personData.personal_number}</bdi>
              </>
            ) : null}
            {personData?.personal_number && personData?.personal_id ? ' · ' : null}
            {personData?.personal_id ? (
              <>
                ת״ז <bdi>{personData.personal_id}</bdi>
              </>
            ) : null}
          </span>
          {awaitsExport(personData?.is_exported_role) ? <PendingExportTag /> : null}
        </div>
        <UnitPicker
          other={other}
          ownUnitLabel={personData ? unitLabel : 'היחידה של המשתמש'}
          disabled={busy || other.busy}
          onSelect={switchUnit}
          onLeave={leave}
        />
      </div>
      {/* one steady area under the header: switching units swaps its content without resizing the window */}
      <div ref={body} style={bodyReady ? undefined : { minHeight: heldHeight }}>
      <FadeIn key={other.unitId ?? 'own'} className="ppl-unit-body" rise={false}>
        {elsewhere ? (
          <OtherUnitRoles key={other.unitId} other={other} person={personData} />
        ) : loadError ? (
          <ErrorNotice error={loadError} onRetry={() => void reload()} title="לא ניתן לטעון את ההרשאות." />
        ) : loading ? (
          <Loading rows={5} />
        ) : !personData ? (
          <Notice tone="bad">לא ניתן למצוא את פרטי המשתמש. ייתכן שהוא הוסר או שאינו שייך ליחידה שלך.</Notice>
        ) : matrix ? (
          <>
            {ownRowClosed ? <Notice tone="warn">לא ניתן לשנות את ההרשאות של עצמך.</Notice> : null}

            {matrix.rows.length ? (
              <div ref={matrixWrap} className="ppl-matrix-wrap pp-wrap">
                <PermissionsCards matrix={matrix} edits={edits} busy={busy} changed={changed} onSetRole={setRole} onSetRequester={setRequester} typeName={typeName} />
              </div>
            ) : (
              <EmptyState title="אין תחומים לשיבוץ">אין תחומים שניתן לשבץ בהם את המשתמש הזה.</EmptyState>
            )}

            <PermissionChanges
              count={changes.length}
              reason={reason}
              problem={reasonProblem}
              disabled={busy}
              onReason={(value) => {
                setReason(value);
                if (reasonProblem) setReasonProblem('');
              }}
            />

            {mobileGap ? <Notice tone="warn">{MOBILE_GRANT_WARNING}</Notice> : null}
            {alreadySaved ? <Notice tone="warn">{alreadySaved}</Notice> : null}
            <FormError>{formError}</FormError>
          </>
        ) : null}
      </FadeIn>
      </div>
    </FormDialog>
  );
}

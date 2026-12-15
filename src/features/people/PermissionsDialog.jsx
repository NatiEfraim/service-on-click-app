'use client';

import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Select } from '@/components/ui/Select';
import { useId, useMemo, useState } from 'react';
import { EmptyState, ErrorNotice, fieldErrors, FormError, Loading, Notice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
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
  REASON_MAX,
  REQUESTER,
} from './permissions';
import { invalidatePeople, usePerson } from './queries';
import { PermissionsCards } from './PermissionsPicker';
import { SAVED_PART_LABEL } from './constants';
import { Reveal } from '@/components/ui/Reveal';
import { markSaved } from './recentlySaved';
import { SaveFailure, savePermissionsPlan, successMessage } from './savePermissions';
import { useMatrixFit } from './useMatrixFit';
import { catalogDepartmentsOf, departmentAreaShown, departmentChoices, departmentProblem, OFFICER_DEPARTMENT_WARNING } from './departmentOptions';
import { DepartmentField } from './DepartmentField';

export function PermissionsDialog({ target, onClose }) {
  const client = useQueryClient();
  const toast = useToast();
  const { me, catalog, typeName, unitName, departmentName } = useSession();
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
  const [departmentEdit, setDepartmentEdit] = useState(null);
  const [unitEdit, setUnitEdit] = useState(null);
  const [reason, setReason] = useState('');
  const [reasonProblem, setReasonProblem] = useState('');
  const [formError, setFormError] = useState('');
  const [departmentIssue, setDepartmentIssue] = useState('');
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

  const approverUser = approver.data?.user ?? null;
  const adminUser = admin.data?.user ?? null;
  const canEditUnit = Boolean(admin.data?.can_edit_unit);
  const units = admin.data?.units ?? [];

  const currentUnitId = personData?.unit_id ?? approverUser?.unit_id ?? adminUser?.unit_id ?? null;
  const currentDepartment = personData?.department_id ?? approverUser?.department_id ?? adminUser?.department_id ?? null;

  const chosenUnitId = !canEditUnit || unitEdit === null ? currentUnitId : Number(unitEdit);
  const unitChanged = canEditUnit && chosenUnitId !== currentUnitId;

  const departmentsOf = (unitId) => {
    if (unitId === null) return [];
    if (canEditUnit) {
      const unit = units.find((item) => item.id === unitId);
      return (unit?.departments ?? []).map((department) => {
        const known = catalog.departments?.find((entry) => entry.id === department.id);
        return { id: department.id, name: department.name, is_shared: known?.is_shared, is_active: known?.is_active };
      });
    }
    return catalogDepartmentsOf(catalog, unitId);
  };

  const requiredRoles = useMemo(() => departmentRequiredRoles(approver.data), [approver.data]);
  // live: follows the grants selected in the dialog, not only the saved ones
  const officerAfterSave = matrix ? needsDepartment(matrix, edits, requiredRoles) : false;
  const showDepartment = SHOW_DEPARTMENTS && departmentAreaShown({ officer: officerAfterSave, unitChanged });

  // the officer grant was deselected: drop the local department edit (adjusting state during render)
  if (!showDepartment && (departmentEdit !== null || departmentIssue)) {
    setDepartmentEdit(null);
    setDepartmentIssue('');
  }

  const liveEdit = showDepartment ? departmentEdit : null;
  const chosenDepartment = liveEdit === null ? currentDepartment : liveEdit === '' ? null : Number(liveEdit);
  const departmentChanged = chosenDepartment !== currentDepartment;
  const orgChanged = unitChanged || departmentChanged;
  const changeCount = changes.length + (orgChanged ? 1 : 0);

  const departments = departmentsOf(chosenUnitId);
  const { options, knowsShared, currentOutside } = departmentChoices({
    departments,
    officer: officerAfterSave,
    currentDepartment,
    currentName: personData?.department_name ?? approverUser?.department_name ?? adminUser?.department_name ?? departmentName(currentDepartment),
    unitChanged,
  });

  const selectUnit = (value) => {
    setUnitEdit(value);
    const list = departmentsOf(Number(value));
    const keep = chosenDepartment !== null && list.some((department) => department.id === chosenDepartment);
    setDepartmentEdit(keep ? String(chosenDepartment) : '');
    setDepartmentIssue('');
    setFormError('');
  };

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
      await Promise.all([invalidatePeople(client), own]);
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
    if (!permissionsChange && !orgChanged) {
      setFormError('לא בוצע שינוי.');
      return;
    }
    // every user belongs to a department (only a unit that has none leaves it empty); an officer's must be shared
    // only checked while the department area is shown; hidden, the saved department is left as it is
    const issue = showDepartment
      ? departmentProblem({ chosen: chosenDepartment, departments, options, knowsShared, officer: officerAfterSave })
      : null;
    setDepartmentIssue(issue ?? '');
    if (issue) return;
    if (problem) return;
    mutation.mutate({
      unit: canEditUnit && orgChanged ? { unitId: chosenUnitId, departmentId: chosenDepartment } : null,
      department: !canEditUnit && departmentChanged ? chosenDepartment : undefined,
      officer: officerAfterSave,
      approver: approverAssignments(matrix, edits),
      admin: adminAssignments(matrix, edits),
      reason: reason.trim() || null,
    });
  }

  const displayName = target.name ?? personData?.name ?? 'משתמש ללא שם';
  const unitLabel = personData ? (personData.unit_name ?? unitName(personData.unit_id)) : '';
  const ownRowClosed = !me.is_super_admin && target.uuid === me.user.uuid;
  const busy = mutation.isPending;
  const { a11y: reasonA11y, error: reasonFieldError } = fieldErrors(ids, { reason: reasonProblem, department: departmentIssue });

  const matrixWrap = useMatrixFit(Boolean(matrix));

  return (
    <FormDialog
      dirty={changes.length > 0 || orgChanged || reason.trim() !== ''}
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
            {SHOW_DEPARTMENTS && canEditUnit ? (
            <Field label="יחידה">
              <Select
                className="input"
                options={units}
                value={unitEdit ?? (currentUnitId === null ? '' : String(currentUnitId))}
                disabled={busy}
                onChange={(event) => selectUnit(event.target.value)}
              />
            </Field>
            ) : null}
          </div>

          <Reveal open={showDepartment} className="ppl-dept-reveal" innerClassName="ppl-dept">
            <div className="ppl-dept-head">
              <b>
                {officerAfterSave ? 'מחלקה לרמ"ד תו"ב' : 'מחלקה ביחידה החדשה'} <span className="ppl-dept-req">חובה</span>
              </b>
              {officerAfterSave ? <p>{OFFICER_DEPARTMENT_WARNING}</p> : null}
            </div>
            <DepartmentField
              value={liveEdit ?? (currentDepartment === null ? '' : String(currentDepartment))}
              chosen={chosenDepartment}
              departments={departments}
              options={options}
              currentOutside={currentOutside}
              officer={officerAfterSave}
              label={officerAfterSave ? 'מחלקה משותפת' : 'מחלקה'}
              disabled={busy || !showDepartment}
              a11y={reasonA11y('department')}
              error={reasonFieldError('department')}
              onChange={(value) => {
                setDepartmentEdit(value);
                setDepartmentIssue('');
                setFormError('');
              }}
            />
          </Reveal>

          {ownRowClosed ? <Notice tone="warn">לא ניתן לשנות את ההרשאות של עצמך.</Notice> : null}

          {matrix.rows.length ? (
            <div ref={matrixWrap} className="ppl-matrix-wrap pp-wrap">
              <PermissionsCards matrix={matrix} edits={edits} busy={busy} changed={changed} onSetRole={setRole} onSetRequester={setRequester} typeName={typeName} />
            </div>
          ) : (
            <EmptyState title="אין תחומים לשיבוץ">אין תחומים שניתן לשבץ בהם את המשתמש הזה.</EmptyState>
          )}

          <p className={`ppl-summary${changeCount ? ' has' : ''}`} role="status">
            {changeCount ? `${changeCount} שינויים ממתינים לשמירה.` : 'לא סומנו שינויים.'}
          </p>

          <Reveal open={changes.length > 0} className="ppl-reason-reveal" innerClassName="ppl-reason">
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

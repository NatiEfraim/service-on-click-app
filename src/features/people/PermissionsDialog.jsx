'use client';

import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Select } from '@/components/ui/Select';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { EmptyState, ErrorNotice, fieldErrors, FormError, Loading, Notice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { ApiError, toApiError } from '@/lib/api/client';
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
  DEPARTMENT_MUST_BE_SHARED,
  DEPARTMENT_REQUIRED,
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

class SaveFailure extends Error {
  constructor(
    apiError,
    saved,
  ) {
    super(apiError.message);
    this.apiError = apiError;
    this.saved = saved;
  }
}

function successMessage(saved) {
  const roles = saved.includes('roles') || saved.includes('admin');
  const org = saved.includes('unit') || saved.includes('department');
  if (roles && org) return 'הפרטים עודכנו. שינוי ההרשאות נרשם בהיסטוריית השינויים.';
  if (roles) return 'ההרשאות עודכנו ונרשמו בהיסטוריית השינויים.';
  if (saved.includes('unit')) return 'שיוך היחידה עודכן.';
  return 'שיוך המחלקה עודכן.';
}

const ROOM_SLACK_PX = 6;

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
    return catalog.departments.filter((department) => department.unit_id === unitId && department.is_active !== false);
  };

  const chosenDepartment = departmentEdit === null ? currentDepartment : departmentEdit === '' ? null : Number(departmentEdit);
  const departmentChanged = chosenDepartment !== currentDepartment;
  const orgChanged = unitChanged || departmentChanged;
  const changeCount = changes.length + (orgChanged ? 1 : 0);

  const requiredRoles = useMemo(() => departmentRequiredRoles(approver.data), [approver.data]);
  const officerAfterSave = matrix ? needsDepartment(matrix, edits, requiredRoles) : false;

  const departments = departmentsOf(chosenUnitId);
  const knowsShared = departments.some((department) => department.is_shared !== undefined);
  // every user belongs to a department; only a unit that has none leaves it empty
  const departmentMissing = chosenDepartment === null && departments.length > 0;
  const options = officerAfterSave && knowsShared ? departments.filter((department) => department.is_shared) : departments;
  const currentOutside =
    !unitChanged && currentDepartment !== null && !options.some((department) => department.id === currentDepartment)
      ? {
          id: currentDepartment,
          name: personData?.department_name ?? approverUser?.department_name ?? adminUser?.department_name ?? departmentName(currentDepartment) ?? 'מחלקה',
          why: departments.some((department) => department.id === currentDepartment) ? 'לא מוכרת לאפליקציה' : 'מושבתת',
        }
      : null;

  const selectUnit = (value) => {
    setUnitEdit(value);
    const list = departmentsOf(Number(value));
    const keep = chosenDepartment !== null && list.some((department) => department.id === chosenDepartment);
    setDepartmentEdit(keep ? String(chosenDepartment) : '');
    setFormError('');
  };

  async function reload() {
    await Promise.all([person.refetch(), approver.refetch(), me.is_super_admin ? admin.refetch() : Promise.resolve()]);
  }

  const mutation = useMutation({
    mutationFn: async (plan) => {
      const saved = [];
      try {
        const unitFirst = plan.unit && plan.unit.departmentId !== null;
        const unitLast = plan.unit && plan.unit.departmentId === null;
        const withGrant = !plan.unit && plan.officer && plan.department !== undefined && plan.department !== null && plan.approver.length > 0;

        if (unitFirst) {
          await peopleApi.setUnit(target.uuid, plan.unit.unitId, plan.unit.departmentId);
          saved.push('unit');
        }
        if (!plan.unit && plan.department !== undefined && plan.department !== null && !withGrant) {
          await peopleApi.setDepartment(target.uuid, plan.department);
          saved.push('department');
        }
        if (plan.approver.length) {
          await peopleApi.assignApprover({
            uuid: target.uuid,
            reason: plan.reason,
            role_assignments: plan.approver,
            ...(withGrant ? { department_id: plan.department } : {}),
          });
          saved.push('roles');
          if (withGrant) saved.push('department');
        }
        if (plan.admin.length) {
          await peopleApi.assignAdmin({ uuid: target.uuid, reason: plan.reason, role_assignments: plan.admin });
          saved.push('admin');
        }
        if (unitLast) {
          await peopleApi.setUnit(target.uuid, plan.unit.unitId, plan.unit.departmentId);
          saved.push('unit');
        }
        if (!plan.unit && plan.department === null) {
          await peopleApi.setDepartment(target.uuid, null);
          saved.push('department');
        }
      } catch (e) {
        throw new SaveFailure(toApiError(e, 'השמירה נכשלה.'), saved);
      }
      return saved;
    },
    onSuccess: async (saved) => {
      toast(successMessage(saved), 'ok');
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
    if (!matrix) return;
    setFormError('');
    setAlreadySaved('');
    const permissionsChange = changes.length > 0;
    const problem = reasonError(reason, permissionsChange);
    setReasonProblem(problem ?? '');
    if (!permissionsChange && !orgChanged) {
      setFormError('לא בוצע שינוי.');
      return;
    }
    if (departmentMissing) {
      setFormError('יש לבחור מחלקה למשתמש.');
      return;
    }
    if (officerAfterSave) {
      if (chosenDepartment === null) {
        setFormError(DEPARTMENT_REQUIRED);
        return;
      }
      if (knowsShared && !options.some((department) => department.id === chosenDepartment)) {
        setFormError(DEPARTMENT_MUST_BE_SHARED);
        return;
      }
    }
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
  const { a11y: reasonA11y, error: reasonFieldError } = fieldErrors(ids, { reason: reasonProblem });

  const matrixWrap = useRef(null);
  useLayoutEffect(() => {
    const wrap = matrixWrap.current;
    const modal = wrap?.closest('.modal');
    if (!wrap || !modal) return undefined;
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const part = (selector) => modal.querySelector(selector)?.offsetHeight ?? 0;
        const reveal = modal.querySelector('.ppl-reason-reveal');
        const revealNow = reveal?.offsetHeight ?? 0;
        const revealTarget = reveal?.classList.contains('open') ? reveal.firstElementChild?.scrollHeight ?? 0 : 0;
        const others = part(':scope > header') + part('.mb') - wrap.offsetHeight - revealNow + revealTarget + part(':scope > footer');
        const room = Math.floor(window.innerHeight * 0.88 - others) - ROOM_SLACK_PX;
        const next = `${Math.max(160, room)}px`;
        if (wrap.style.maxHeight !== next) wrap.style.maxHeight = next;
      });
    };
    fit();
    window.addEventListener('resize', fit);
    const observer = new ResizeObserver(fit);
    for (const part of modal.querySelectorAll(':scope > header, :scope > footer, .ppl-head, .ppl-summary, .ppl-reason-reveal')) observer.observe(part);
    const flips = new MutationObserver(fit);
    const reveal = modal.querySelector('.ppl-reason-reveal');
    if (reveal) flips.observe(reveal, { attributes: true, attributeFilter: ['class'] });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', fit);
      observer.disconnect();
      flips.disconnect();
    };
  }, [Boolean(matrix)]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <FormDialog
      dirty={changes.length > 0 || orgChanged || reason.trim() !== ''}
      title={`הרשאות: ${displayName}`}
      wide
      onClose={onClose}
      busy={busy}
      submitDisabled={!matrix}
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
            {SHOW_DEPARTMENTS ? (
            <>
            {canEditUnit ? (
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
            <Field label={officerAfterSave ? 'מחלקה (חובה, משותפת לרמ"ד תו"ב)' : 'מחלקה'}>
              <Select
                className="input"
                value={departmentEdit ?? (currentDepartment === null ? '' : String(currentDepartment))}
                disabled={busy}
                aria-required={departments.length > 0 ? 'true' : undefined}
                onChange={(event) => {
                  setDepartmentEdit(event.target.value);
                  setFormError('');
                }}
              >
                {departments.length === 0 ? (
                  <option value="">ללא מחלקה</option>
                ) : chosenDepartment === null ? (
                  <option value="" disabled>
                    יש לבחור מחלקה
                  </option>
                ) : null}
                {currentOutside ? (
                  <option value={currentOutside.id} disabled={officerAfterSave}>
                    {currentOutside.name} ({currentOutside.why})
                  </option>
                ) : null}
                {options.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </Select>
            </Field>
            </>
            ) : null}
          </div>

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

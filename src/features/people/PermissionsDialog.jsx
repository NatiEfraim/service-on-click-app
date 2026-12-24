'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { awaitsExport, PendingExportTag } from '@/components/ui/PendingExportTag';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorNotice, FormError, Loading, Notice } from '@/components/ui/Feedback';
import { FadeIn } from '@/components/ui/FadeIn';
import { FormDialog, useDiscardGuard } from '@/components/ui/FormDialog';
import { ApiError } from '@/lib/api/client';
import { keys } from '@/lib/api/keys';
import { isMobilePhone, isMobileSyncedType, MOBILE_GRANT_WARNING } from '@/lib/mobileSync';
import { useSession } from '@/providers/SessionProvider';
import { useConfirm, useToast } from '@/providers/UiProvider';
import {
  adminAssignments,
  approverAssignments,
  cellKey,
  needsDepartment,
  pendingChanges,
  reasonError,
  REQUESTER,
} from './permissions';
import { invalidatePeople } from './queries';
import { PermissionsCards } from './PermissionsPicker';
import { SAVED_PART_LABEL } from './constants';
import { DepartmentField } from './DepartmentField';
import { PermissionChanges } from './PermissionChanges';
import { SAVED_MESSAGE, SaveFailure, saveUnitPermissions } from './savePermissions';
import { SeparateRoles } from './SeparateRoles';
import { UnitPicker } from './UnitPicker';
import { chosenRoles, DEPARTMENT_LOCKED, INVALID_GRANT, NOT_MINE_TO_EDIT, unitDepartment, withoutRoles } from './unitRoles';
import { useMatrixFit } from './useMatrixFit';
import { useUnitPermissions } from './useUnitPermissions';
import { markSaved, settlePending } from './recentlySaved';
import { officerDepartmentProblem } from './userDepartment';

/** One form for every unit: useUnitPermissions reads the picked one (null: the user's own), saveUnitPermissions saves it. */
export function PermissionsDialog({ target, onClose }) {
  const client = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { me, catalog, typeName, unitName } = useSession();

  const [unitId, setUnitId] = useState(null);
  const [edits, setEdits] = useState({});
  const [department, setDepartment] = useState(undefined);
  const [removeAsked, setRemoveAsked] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonProblem, setReasonProblem] = useState('');
  const [formError, setFormError] = useState('');
  const [alreadySaved, setAlreadySaved] = useState('');

  const view = useUnitPermissions({ target, unitId });
  const { own, person, unit, placement, matrix } = view;

  const changes = matrix ? pendingChanges(matrix, edits) : [];
  const changed = new Set(changes.map((change) => cellKey(change.role, change.bookingTypeId)));
  const officer = matrix ? needsDepartment(matrix, edits, view.officerRoles) : false;
  const mobileGap = !isMobilePhone(person?.phone) && changes.some((change) => change.to && isMobileSyncedType(change.bookingTypeId));

  // another unit: its roles as they will be saved, and the department that limits all of them
  const chosen = !own && matrix ? chosenRoles(matrix, edits) : { roles: [], invalid: false };
  const departments = unit?.departments ?? [];
  const limit = unitDepartment({ placement, departments, picked: department, officer, hasRoles: chosen.roles.length > 0, only: unit?.department_limit ?? null });
  const notMine = !own && placement?.can_edit === false;

  // taken off with a DELETE: all of another unit's roles once none is left, or the ones given apart in the own unit
  const removing = Boolean(placement) && (own ? removeAsked : !chosen.roles.length && (removeAsked || changes.length > 0));
  const count = changes.length + (limit.changed ? 1 : 0) + (removing && (own || !changes.length) ? 1 : 0);

  function setRole(row, role) {
    setEdits((current) => {
      const updated = { ...current };
      for (const [other, cell] of Object.entries(row.cells)) {
        if (other !== REQUESTER && cell.lock === null) updated[cellKey(other, row.bookingTypeId)] = other === role;
      }
      return updated;
    });
    if (!own) setRemoveAsked(false);
    setFormError('');
  }
  function setRequester(row, value) {
    setEdits((current) => ({ ...current, [cellKey(REQUESTER, row.bookingTypeId)]: value }));
    setFormError('');
  }
  function toggleRemoval() {
    if (!own) setEdits(removing ? {} : withoutRoles(matrix));
    setRemoveAsked(!removing);
    setFormError('');
  }

  const refreshLists = () => Promise.all([invalidatePeople(client), target.uuid === me.user.uuid ? client.invalidateQueries({ queryKey: keys.me }) : null]);

  const mutation = useMutation({
    mutationFn: (plan) => saveUnitPermissions(target.uuid, unitId, plan),
    onSuccess: async () => {
      toast(SAVED_MESSAGE, 'ok');
      markSaved(target.uuid);
      onClose();
      try {
        await refreshLists();
      } finally {
        settlePending(target.uuid);
      }
    },
    onError: async (e) => {
      const { apiError, saved } = e instanceof SaveFailure ? e : new SaveFailure(new ApiError(0, 'השמירה נכשלה.'), []);
      // 409 / 404: the roles changed meanwhile
      const outdated = apiError.stale || apiError.status === 404;
      if (saved.length) setAlreadySaved(`כבר נשמרו: ${saved.map((part) => SAVED_PART_LABEL[part]).join(', ')}.`);
      if (outdated) toast(apiError.message, 'bad');
      else setFormError(apiError.message);
      if (saved.length || outdated) await Promise.all([saved.length ? refreshLists() : null, view.reload()]);
    },
  });
  const busy = mutation.isPending;
  const ready = Boolean(matrix) && !view.error && !view.loading && !notMine;

  function ruleProblem() {
    if (!own) {
      return chosen.invalid ? INVALID_GRANT : limit.problem;
    }
    return officer && changes.length
      ? officerDepartmentProblem({ unitId: view.ownUnitId, departmentId: view.ownDepartmentId, catalog, superAdmin: me.is_super_admin })
      : null;
  }

  async function submit() {
    if (!ready || busy) return;
    setAlreadySaved('');
    const missingReason = reasonError(reason, count > 0);
    setReasonProblem(missingReason ?? '');
    const problem = count ? ruleProblem() : 'לא בוצע שינוי.';
    setFormError(problem ?? '');
    if (problem || missingReason) return;
    if (removing) {
      const ok = await confirm({
        title: own ? 'להסיר את התפקידים שניתנו בנפרד?' : 'להסיר את כל התפקידים ביחידה זו?',
        body: own
          ? 'התפקידים שניתנו למשתמש בנפרד ביחידה שלו יוסרו. התפקידים שבטבלה נשמרים כפי שסומנו.'
          : `כל התפקידים של המשתמש ביחידה ${placement.unit_name ?? unit.name}${me.is_super_admin ? '' : ', בתחומים שבניהולך,'} יוסרו.`,
        confirmLabel: 'הסרה',
        tone: 'danger',
      });
      if (!ok) return;
    }
    const why = reason.trim();
    mutation.mutate(
      own
        ? { approver: approverAssignments(matrix, edits), admin: adminAssignments(matrix, edits), removeFrom: removing ? placement.unit_id : null, reason: why }
        : { roles: chosen.roles, departmentId: limit.id, held: Boolean(placement), reason: why },
    );
  }

  const dirty = count > 0 || reason.trim() !== '';
  const guard = useDiscardGuard({ dirty, busy });
  const leave = (then) => guard(then, { title: 'לעבור בלי לשמור?', confirmLabel: 'מעבר בלי שמירה' });

  // while the picked unit loads, the area keeps the height it had, so the window does not collapse and grow back
  const body = useRef(null);
  const [heldHeight, setHeldHeight] = useState(0);

  function switchUnit(next) {
    if (next === unitId) return;
    void leave(() => {
      setHeldHeight(body.current?.offsetHeight ?? 0);
      setUnitId(next);
      setEdits({});
      setDepartment(undefined);
      setRemoveAsked(false);
      setReason('');
      setReasonProblem('');
      setFormError('');
      setAlreadySaved('');
    });
  }

  // the box is fitted again whenever a part around it comes or goes
  const matrixWrap = useMatrixFit(ready ? `${unitId ?? 'own'}|${limit.shown}|${limit.narrows}|${limit.wholeUnit}|${limit.problem ?? ''}|${Boolean(placement)}` : '');

  const displayName = target.name ?? person?.name ?? 'משתמש ללא שם';
  const unitLabel = person ? (person.unit_name ?? unitName(person.unit_id)) : '';
  // the picker assigns roles, so it goes by the site's names, the own unit too
  const ownPickLabel = person ? (catalog.units.find((row) => row.id === person.unit_id)?.name ?? unitLabel) : 'היחידה של המשתמש';
  const ownRowClosed = !me.is_super_admin && target.uuid === me.user.uuid;

  return (
    <FormDialog dirty={dirty} title={`הרשאות: ${displayName}`} wide onClose={onClose} busy={busy} submitDisabled={!ready} onSubmit={() => void submit()}>
      <div className="ppl-unitbar">
        <div className="who">
          {view.picksUnit ? null : <b>{unitLabel}</b>}
          <span>
            {person?.personal_number ? (
              <>
                מספר אישי <bdi>{person.personal_number}</bdi>
              </>
            ) : null}
            {person?.personal_number && person?.personal_id ? ' · ' : null}
            {person?.personal_id ? (
              <>
                ת״ז <bdi>{person.personal_id}</bdi>
              </>
            ) : null}
          </span>
          {awaitsExport(person?.is_exported_role) ? <PendingExportTag /> : null}
        </div>
        {view.picksUnit ? (
          <UnitPicker
            unitId={unitId}
            choices={view.choices}
            error={view.choicesError}
            onRetry={view.retryChoices}
            ownUnitLabel={ownPickLabel}
            disabled={busy}
            onSelect={switchUnit}
            onLeave={leave}
          />
        ) : null}
      </div>
      {/* one steady area under the header: switching units swaps its content without resizing the window */}
      <div ref={body} style={view.loading ? { minHeight: heldHeight } : undefined}>
        <FadeIn key={unitId ?? 'own'} className="ppl-unit-body" rise={false}>
          {view.error ? (
            <ErrorNotice error={view.error} onRetry={() => void view.reload()} title="לא ניתן לטעון את ההרשאות." />
          ) : view.loading ? (
            <Loading rows={5} />
          ) : !matrix ? (
            <Notice tone="bad">
              {own ? 'לא ניתן למצוא את פרטי המשתמש. ייתכן שהוא הוסר או שאינו שייך ליחידה שלך.' : 'היחידה כבר לא זמינה לשיבוץ. יש לבחור יחידה אחרת.'}
            </Notice>
          ) : (
            <>
              {ownRowClosed ? <Notice tone="warn">לא ניתן לשנות את ההרשאות של עצמך.</Notice> : null}
              {notMine ? <Notice tone="warn">{NOT_MINE_TO_EDIT}</Notice> : null}

              {matrix.rows.length ? (
                <div ref={matrixWrap} className="ppl-matrix-wrap pp-wrap">
                  <PermissionsCards matrix={matrix} edits={edits} busy={busy || notMine} changed={changed} onSetRole={setRole} onSetRequester={setRequester} typeName={typeName} />
                </div>
              ) : (
                <EmptyState title="אין תחומים לשיבוץ">אין תחומים שניתן לשבץ בהם את המשתמש הזה.</EmptyState>
              )}

              {limit.shown ? (
                <div className="ppl-limit">
                  <DepartmentField
                    label={officer ? 'מחלקה (חובה לרמ"ד תו"ב)' : 'הגבלה למחלקה'}
                    allLabel={officer ? undefined : 'כל היחידה, בלי הגבלה למחלקה'}
                    value={limit.id ?? ''}
                    chosen={limit.id}
                    departments={departments}
                    options={departments}
                    currentOutside={limit.outside}
                    officer={officer}
                    disabled={busy || limit.locked || notMine}
                    onChange={(value) => {
                      setDepartment(value === '' ? null : Number(value));
                      setFormError('');
                    }}
                  />
                  <p>{placement?.has_other_roles ? DEPARTMENT_LOCKED : 'המחלקה מגבילה את כל התפקידים של המשתמש ביחידה הזו.'}</p>
                  {limit.narrows ? <Notice tone="warn">{'התפקידים הקיימים ביחידה חלים היום על כולה. בחירת מחלקה לרמ"ד תו"ב תצמצם גם אותם למחלקה הזו.'}</Notice> : null}
                  {limit.wholeUnit ? <Notice tone="warn">אחרי השמירה כל התפקידים ביחידה הזו יחולו על כל היחידה.</Notice> : null}
                  {limit.outside && limit.id === limit.outside.id ? <Notice tone="warn">{limit.problem}</Notice> : null}
                </div>
              ) : null}

              {placement && own ? <SeparateRoles placement={placement} removing={removing} disabled={busy} typeName={typeName} onToggle={toggleRemoval} /> : null}
              {placement?.roles.length && !own && !notMine ? (
                <div>
                  <Button size="sm" variant={removing ? 'default' : 'danger'} disabled={busy} onClick={toggleRemoval}>
                    {removing ? 'ביטול ההסרה' : 'הסרת כל התפקידים ביחידה זו'}
                  </Button>
                </div>
              ) : null}

              <PermissionChanges
                count={count}
                note={limit.wholeUnit ? 'כולל גישה לכל היחידה' : undefined}
                reason={reason}
                problem={reasonProblem}
                disabled={busy}
                onReason={(value) => {
                  setReason(value);
                  setReasonProblem('');
                }}
              />

              {mobileGap ? <Notice tone="warn">{MOBILE_GRANT_WARNING}</Notice> : null}
              {alreadySaved ? <Notice tone="warn">{alreadySaved}</Notice> : null}
              <FormError>{formError}</FormError>
            </>
          )}
        </FadeIn>
      </div>
    </FormDialog>
  );
}

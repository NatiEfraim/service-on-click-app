'use client';

import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Select } from '@/components/ui/Select';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { EmptyState, ErrorNotice, fieldErrors, FormError, Loading, Notice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { ApiError } from '@/lib/api/client';
import { peopleApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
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





/** A save is up to three calls in a row; this says which one failed and what was already saved before it. */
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
  if (roles && saved.includes('department')) return 'הפרטים עודכנו. שינוי ההרשאות נרשם בהיסטוריית השינויים.';
  if (roles) return 'ההרשאות עודכנו ונרשמו בהיסטוריית השינויים.';
  return 'שיוך המחלקה עודכן.';
}

/** Room left unused under the window's height cap when the domains table is sized to fill it (see the fit below). */
const ROOM_SLACK_PX = 6;

/** Department and permissions matrix of one person; saving sends only changed booking types, with a required reason. */
export function PermissionsDialog({ target, onClose }) {
  const client = useQueryClient();
  const toast = useToast();
  const { me, catalog, typeName, unitName, departmentName } = useSession();
  const caller = useMemo(() => callerFrom(me), [me]);
  const ids = useId();

  // read fresh on open, dropped on close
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
  /** Sets a domain to one role (or none): that role on, every other open role of the domain off (one role per domain). */
  const setRole = (row, role) => {
    setEdits((current) => {
      const updated = { ...current };
      for (const [other, cell] of Object.entries(row.cells)) {
        // the requester flag is not one of the domain's roles: choosing a role leaves it as it is
        if (other !== REQUESTER && cell.lock === null) updated[cellKey(other, row.bookingTypeId)] = other === role;
      }
      return updated;
    });
    setFormError('');
  };
  /**
   * The requester flag (פתיחת קריאה, `is_user`): whether the person may open requests of the domain. Not one of the
   * domain's roles - it is set and unset on its own, and a role change never touches it.
   */
  const setRequester = (row, value) => {
    setEdits((current) => ({ ...current, [cellKey(REQUESTER, row.bookingTypeId)]: value }));
    setFormError('');
  };
  const [departmentEdit, setDepartmentEdit] = useState(null);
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

  // the same person from both answers: the user record and `get-approver-permissions.user` (unit_id, department_id,
  // department_name), whichever carries the field
  const approverUser = approver.data?.user ?? null;
  const unitId = personData?.unit_id ?? approverUser?.unit_id ?? null;
  const currentDepartment = personData?.department_id ?? approverUser?.department_id ?? null;
  const chosenDepartment = departmentEdit === null ? currentDepartment : departmentEdit === '' ? null : Number(departmentEdit);
  const departmentChanged = departmentEdit !== null && chosenDepartment !== currentDepartment;
  const changeCount = changes.length + (departmentChanged ? 1 : 0);

  /**
   * Whether the save leaves the person a רמ"ד תו"ב: that role is scoped by department on both systems, so it may be
   * held only with one, and only with one of the departments the mobile app knows (`is_shared`). The roles that demand
   * it are the server's own answer (`department_required_flags`), never a list of our own.
   */
  const requiredRoles = useMemo(() => departmentRequiredRoles(approver.data), [approver.data]);
  const officerAfterSave = matrix ? needsDepartment(matrix, edits, requiredRoles) : false;

  // active departments of the person's own unit (never the viewer's: a super admin sees every unit's)
  const departments = unitId === null ? [] : catalog.departments.filter((department) => department.unit_id === unitId && department.is_active !== false);
  // an older server sends no `is_shared`: then nothing is filtered out and the server's 422 remains the answer
  const knowsShared = departments.some((department) => department.is_shared !== undefined);
  const options = officerAfterSave && knowsShared ? departments.filter((department) => department.is_shared) : departments;
  // the current department stays visible even when it is no longer an option - switched off, or (for a רמ"ד תו"ב) a
  // local department the app does not know - so the select shows where the person sits instead of someone else's row
  const currentOutside =
    currentDepartment !== null && !options.some((department) => department.id === currentDepartment)
      ? {
          id: currentDepartment,
          name: personData?.department_name ?? approverUser?.department_name ?? departmentName(currentDepartment) ?? 'מחלקה',
          why: departments.some((department) => department.id === currentDepartment) ? 'לא מוכרת לאפליקציה' : 'מושבתת',
        }
      : null;

  async function reload() {
    await Promise.all([person.refetch(), approver.refetch(), me.is_super_admin ? admin.refetch() : Promise.resolve()]);
  }

  const mutation = useMutation({
    mutationFn: async (plan) => {
      const saved = [];
      try {
        /*
         * Granting a רמ"ד תו"ב: the department rides along with the grant (`department_id` on assign-approver-role).
         * A call of its own would be refused while the person still has no department, and two calls would write two
         * audit rows for one decision. Without a role change there is nothing to ride along with, so the department
         * goes on its own.
         */
        const withGrant = plan.officer && plan.department !== undefined && plan.department !== null && plan.approver.length > 0;

        if (plan.department !== undefined && plan.department !== null && !withGrant) {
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
        // Taking a department away only works once the רמ"ד תו"ב role is gone (assign-approver-role never clears one),
        // so it goes last.
        if (plan.department === null) {
          await peopleApi.setDepartment(target.uuid, null);
          saved.push('department');
        }
      } catch (e) {
        throw new SaveFailure(e instanceof ApiError ? e : new ApiError(0, 'השמירה נכשלה.'), saved);
      }
      return saved;
    },
    onSuccess: async (saved) => {
      toast(successMessage(saved), 'ok');
      onClose();
      // a person's own permissions decide their own menu
      const own = target.uuid === me.user.uuid ? client.invalidateQueries({ queryKey: keys.me }) : Promise.resolve();
      await Promise.all([invalidatePeople(client), own]);
    },
    onError: async (e) => {
      const failure = e instanceof SaveFailure ? e : new SaveFailure(new ApiError(0, 'השמירה נכשלה.'), []);
      const { apiError, saved } = failure;

      if (saved.length) {
        // partial success: refresh the lists and this dialog
        setAlreadySaved(`כבר נשמרו: ${saved.map((part) => SAVED_PART_LABEL[part]).join(', ')}.`);
        const own = target.uuid === me.user.uuid ? client.invalidateQueries({ queryKey: keys.me }) : Promise.resolve();
        await Promise.all([invalidatePeople(client), own, reload()]);
      }

      if (apiError.stale) {
        // changed by someone else: show the current state, keep the user's ticks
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
    if (!permissionsChange && !departmentChanged) {
      setFormError('לא בוצע שינוי.');
      return;
    }
    // the server's own refusals, said before the save instead of after it (nothing of a refused call is written)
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
      department: departmentChanged ? chosenDepartment : undefined,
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

  // The domains table's box gets the room the window has left: the window's cap (88% of the screen) minus all its other
  // parts. Those do not depend on the box's own height, so setting it never changes the sum again (no loop), and the
  // window itself never needs to scroll. Measured again when the window size changes or a part above / below grows.
  const matrixWrap = useRef(null);
  useLayoutEffect(() => {
    const wrap = matrixWrap.current;
    const modal = wrap?.closest('.modal');
    if (!wrap || !modal) return undefined;
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // the parts' own heights (not the window's, which SmoothSize may be gliding at that moment): title, body
        // (its natural height, inside SmoothSize) without the table's box, and the buttons
        const part = (selector) => modal.querySelector(selector)?.offsetHeight ?? 0;
        // the reason field counts at the height it is folding to (its full height when opening, none when closing), not
        // the height it has mid-fold: the table's box gets its new size at once and glides there in step with the fold
        // (people.css), so the window's total height stays put instead of wobbling a frame behind the fold
        const reveal = modal.querySelector('.ppl-reason-reveal');
        const revealNow = reveal?.offsetHeight ?? 0;
        const revealTarget = reveal?.classList.contains('open') ? reveal.firstElementChild?.scrollHeight ?? 0 : 0;
        const others = part(':scope > header') + part('.mb') - wrap.offsetHeight - revealNow + revealTarget + part(':scope > footer');
        // a few pixels short of the cap: filling it exactly left the window one rounding (or one frame of its height glide)
        // away from overflowing, and for that frame it showed its own scrollbar, shoving the whole content sideways
        const room = Math.floor(window.innerHeight * 0.88 - others) - ROOM_SLACK_PX;
        const next = `${Math.max(160, room)}px`;
        if (wrap.style.maxHeight !== next) wrap.style.maxHeight = next;
      });
    };
    fit();
    window.addEventListener('resize', fit);
    // a part other than the table changing height (the change summary, an error line) refits; the table does not count
    const observer = new ResizeObserver(fit);
    for (const part of modal.querySelectorAll(':scope > header, :scope > footer, .ppl-head, .ppl-summary, .ppl-reason-reveal')) observer.observe(part);
    // the reason field starting to open or close (its class flips): refit right away, so both glides start in the same frame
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
      dirty={changes.length > 0 || (departmentEdit !== null && departmentEdit !== (currentDepartment === null ? '' : String(currentDepartment))) || reason.trim() !== ''}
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
            <Field label={officerAfterSave ? 'מחלקה (חובה לרמ"ד תו"ב)' : 'מחלקה'}>
              <Select
                className="input"
                value={departmentEdit ?? (currentDepartment === null ? '' : String(currentDepartment))}
                disabled={busy}
                aria-required={officerAfterSave ? 'true' : undefined}
                onChange={(event) => {
                  setDepartmentEdit(event.target.value);
                  setFormError('');
                }}
              >
                {/* a רמ"ד תו"ב may not be left without a department: the empty choice turns into a prompt, kept as an
                    option so the box shows it instead of silently landing on the first department */}
                {officerAfterSave ? (
                  chosenDepartment === null ? (
                    <option value="" disabled>
                      יש לבחור מחלקה
                    </option>
                  ) : null
                ) : (
                  <option value="">ללא מחלקה</option>
                )}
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

          {/* shown only once a permission was changed; stays mounted (keeps the typed text) and fades / folds away when
              the changes are undone. Stays in view above the buttons while the table scrolls. */}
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

          {alreadySaved ? <Notice tone="warn">{alreadySaved}</Notice> : null}
          <FormError>{formError}</FormError>
        </>
      ) : null}
    </FormDialog>
  );
}

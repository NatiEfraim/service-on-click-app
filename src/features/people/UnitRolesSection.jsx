'use client';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chips';
import { Loading, Notice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { Select } from '@/components/ui/Select';
import { PermissionsCards } from './PermissionsPicker';
import {
  changedCells,
  NO_DEPARTMENT_VALUE,
  NOT_IN_SYSTEM,
  NOT_IN_SYSTEM_TIP,
  OFFICER_NEEDS_UNIT_DEPARTMENT,
  OTHER_UNITS_HINT,
  OTHER_UNITS_TITLE,
  unitSummary,
} from './unitRoles';
import './unitRoles.css';

const NO_ROLES = new Set();

function UnitCard({ unit, busy, typeName, departmentRequired, onDepartment, onSetRole, onRemove, onRestore }) {
  // a רמ"ד תו"ב role needs a department of the unit: until one is picked it cannot be newly given here
  const blockedRoles = unit.departmentId == null ? departmentRequired : NO_ROLES;
  const pending = unit.changes.length > 0;

  return (
    <article className={`ur-unit${pending ? ' changed' : ''}${unit.removed ? ' removed' : ''}`}>
      <header className="ur-unit-head">
        <div className="ur-unit-title">
          <b>{unit.unitName}</b>
          {!unit.inSystem ? <Chip tone="warn" title={NOT_IN_SYSTEM_TIP}>{NOT_IN_SYSTEM}</Chip> : null}
          {unit.isOwnUnit ? <Chip title="המשתמש עבר ליחידה זו אחרי השיבוץ: התפקידים נוספים על אלה שלמעלה">היחידה של המשתמש</Chip> : null}
          {unit.isNew ? <Chip tone="acc">חדשה</Chip> : null}
          <span className="small muted">{unitSummary(unit)}</span>
        </div>
        {unit.removed ? (
          <Button size="sm" disabled={busy} onClick={() => onRestore(unit.unitId)}>
            ביטול ההסרה
          </Button>
        ) : (
          <Button size="sm" variant="ghost" icon="trash" disabled={busy} onClick={() => onRemove(unit.unitId)}>
            הסרת היחידה
          </Button>
        )}
      </header>

      {unit.removed ? null : (
        <div className="ur-unit-body">
          {unit.departments.length ? (
            <Field label="מחלקה (לא חובה)">
              <Select
                value={unit.departmentId == null ? NO_DEPARTMENT_VALUE : String(unit.departmentId)}
                disabled={busy}
                onChange={(event) => onDepartment(unit.unitId, event.target.value === NO_DEPARTMENT_VALUE ? null : Number(event.target.value))}
                all="כל היחידה"
                options={unit.departments}
                optionValue={(department) => String(department.id)}
                optionLabel={(department) => department.name}
              />
            </Field>
          ) : (
            <p className="small muted ur-no-departments">ליחידה אין מחלקות במערכת - התפקידים חלים על כל היחידה.</p>
          )}
          <PermissionsCards
            matrix={unit.matrix}
            edits={unit.edits}
            busy={busy}
            changed={changedCells(unit)}
            onSetRole={(row, role) => onSetRole(unit.unitId, row, role)}
            onSetRequester={() => {}}
            typeName={typeName}
            blockedRoles={blockedRoles}
            blockedReason={OFFICER_NEEDS_UNIT_DEPARTMENT}
          />
        </div>
      )}
    </article>
  );
}

/**
 * The super admin's "תפקידים ביחידות נוספות" inside the permissions dialog: one card per unit the person holds roles in
 * besides their own, and a search select to add one. Saved together with the rest of the dialog (one reason).
 */
export function UnitRolesSection({ units, choices, loading, error, onRetry, busy, typeName, departmentRequired, onAdd, onDepartment, onSetRole, onRemove, onRestore }) {
  return (
    <section className="ur-section" aria-label={OTHER_UNITS_TITLE}>
      <header className="ur-head">
        <b>{OTHER_UNITS_TITLE}</b>
        <span className="small muted">{OTHER_UNITS_HINT}</span>
      </header>

      {error ? (
        <Notice tone="bad">
          לא ניתן לטעון את התפקידים ביחידות נוספות.{' '}
          <Button size="sm" onClick={onRetry}>
            ניסיון נוסף
          </Button>
        </Notice>
      ) : loading ? (
        <Loading rows={2} />
      ) : (
        <>
          {units.length ? (
            <div className="ur-units">
              {units.map((unit) => (
                <UnitCard
                  key={unit.unitId}
                  unit={unit}
                  busy={busy}
                  typeName={typeName}
                  departmentRequired={departmentRequired}
                  onDepartment={onDepartment}
                  onSetRole={onSetRole}
                  onRemove={onRemove}
                  onRestore={onRestore}
                />
              ))}
            </div>
          ) : (
            <p className="small muted">אין למשתמש תפקידים ביחידות נוספות.</p>
          )}
          <div className="ur-add">
            <SearchSelect
              value=""
              disabled={busy || choices.length === 0}
              placeholder={choices.length ? '+ הוספת יחידה' : 'אין יחידות נוספות לבחירה'}
              searchPlaceholder="חיפוש לפי שם יחידה"
              emptyText="לא נמצאו יחידות"
              options={choices}
              onChange={(value) => onAdd(Number(value))}
              aria-label="הוספת יחידה"
            />
          </div>
        </>
      )}
    </section>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { UNIT_NOT_CREATED_ROLES, UnitNotCreatedHint } from '@/features/org/UnitNotCreatedHint';
import { ErrorNotice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { SearchSelect } from '@/components/ui/SearchSelect';

const OWN = 'own';

/**
 * The unit list at the top of the permissions dialog. `unitId` null is the user's own unit; `choices` are the others,
 * null until they load. `onLeave(then)` asks before unsaved changes are lost.
 */
export function UnitPicker({ unitId, choices, error, onRetry, ownUnitLabel, disabled, onSelect, onLeave }) {
  const router = useRouter();
  // on screen from the first frame (and staying, even when the other units can't be listed), so nothing moves in later
  const items = [{ id: OWN, name: ownUnitLabel, in_system: true, own: true }, ...(choices ?? [])];
  const failed = error && !choices && error.status !== 403;
  const create = (href, event) => {
    event.currentTarget.closest('[popover]')?.hidePopover();
    void onLeave(() => router.push(href));
  };
  return (
    <div className="ppl-unit-pick">
      <Field label="יחידה">
        <SearchSelect
          value={unitId ?? OWN}
          disabled={disabled || !choices}
          options={items}
          optionValue={(item) => item.id}
          optionLabel={(item) => (item.own ? `${item.name} (היחידה של המשתמש)` : item.holds ? `${item.name} · יש תפקידים` : item.name)}
          optionDisabled={(item) => !item.in_system && !item.holds}
          optionHint={(item) => <UnitNotCreatedHint vaticanId={item.vatican_id} onCreate={create} text={UNIT_NOT_CREATED_ROLES} />}
          onChange={(value) => onSelect(value === OWN ? null : Number(value))}
        />
      </Field>
      {failed ? <ErrorNotice error={error} onRetry={onRetry} title="לא ניתן לטעון את היחידות הנוספות." /> : null}
    </div>
  );
}

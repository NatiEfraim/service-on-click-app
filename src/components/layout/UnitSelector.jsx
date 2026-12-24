'use client';

import { Icon } from '@/components/ui/Icon';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { ALL_UNITS, unitsText } from '@/lib/unitSelection';
import { useUnitSelection } from '@/lib/useUnitSelection';
import { useSession } from '@/providers/SessionProvider';

const unitId = (unit) => unit.id;
const unitLabel = (unit) => (unit.own ? `${unit.name} (היחידה שלי)` : unit.name);

/** The units the whole site is narrowed to, in the top bar. While narrowed it turns light, and a button that clears it slides open inside it: the pill keeps its width, so the menu does not move. */
export function UnitSelector() {
  const { me } = useSession();
  const { available, several, selected, units, select, reset } = useUnitSelection();
  if (!several) return null;
  return (
    <div className="unit-pick" data-filtered={selected ? 'true' : undefined}>
      <SearchSelect
        multiple
        searchable={me.is_super_admin || undefined}
        aria-label={selected ? 'האתר מסונן לפי יחידות' : 'יחידות'}
        value={units}
        onChange={(value) => select(value.split(',').map(Number))}
        all={ALL_UNITS}
        // the names as the bar shows them: without the mark of the own unit
        summary={(labels) => unitsText(available.filter((unit) => labels.includes(unitLabel(unit))), available.length)}
        searchPlaceholder="חיפוש יחידה"
        options={available}
        optionValue={unitId}
        optionLabel={unitLabel}
      />
      <button type="button" className="unit-pick-reset" disabled={!selected} aria-hidden={!selected || undefined} aria-label="ביטול הסינון, הצגת כל היחידות" data-tip={selected ? 'הצגת כל היחידות' : undefined} onClick={reset}>
        <Icon name="x" />
      </button>
    </div>
  );
}

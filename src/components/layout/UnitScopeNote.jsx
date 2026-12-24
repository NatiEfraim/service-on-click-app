'use client';

import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Feedback';
import { useUnitSelection } from '@/lib/useUnitSelection';

/** On a screen the choice does not reach (its data has no unit filter): says so, while units are chosen. */
export function UnfilteredNote({ style }) {
  const { selected } = useUnitSelection();
  if (!selected) return null;
  return <Notice style={style}>הסינון לפי יחידות לא חל על המסך הזה. מוצגים בו נתונים מכל היחידות.</Notice>;
}

/** Under an empty list: it holds the chosen units only, and a button shows them all. Nothing while no unit is chosen. */
export function UnitScopeNote() {
  const { selected, offered, reset } = useUnitSelection();
  if (!selected) return null;
  return (
    <div style={{ marginTop: 10 }}>
      <p style={{ margin: '0 0 8px' }}>האתר מסונן ומציג רק את: {offered.map((unit) => unit.name).join(', ')}.</p>
      <Button size="sm" onClick={reset}>
        הצגת כל היחידות
      </Button>
    </div>
  );
}

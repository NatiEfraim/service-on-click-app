'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { AnimatedText } from '@/components/ui/AnimatedText';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { SmoothSize } from '@/components/ui/SmoothSize';
import { usePresence } from '@/components/ui/usePresence';
import { actionVariant } from '@/lib/labels';
import { EASE_OUT, prefersReducedMotion } from '@/lib/motion';
import { useSession } from '@/providers/SessionProvider';
import { BULK_MAX, bulkActions, canBulkSelect, pickAll, togglePick } from './bulk';
import { BulkActionDialog } from './BulkActionDialog';

/** How long the bar's buttons take to fold away when the pick is cleared. */
const ACTIONS_EXIT_MS = 200;

/**
 * Picking several bookings in a list and deciding them together (up to BULK_MAX). `rows` is the list as loaded now; the
 * selection is kept by serial and read back from `rows`, so a reload brings fresh versions. A new `resetKey` (the list's
 * filters) drops the selection. Render `bar` above the list and `dialog` anywhere; give each Ticket `select(row)`.
 * The bar offers every move any picked booking offers (bulkActions), and a move goes only to the bookings that offer it.
 * `decideMany(serials, outcome)` (useStatusAction's) stamps the moved rows green ✓ / red ✗ and slides them out, as a
 * single decision does, then reloads the list.
 */
export function useBulkActions(rows, resetKey, { decideMany } = {}) {
  const { statusLabel } = useSession();
  const [picked, setPicked] = useState(() => new Set());
  // the move being run: its target status, and the move as it was when picked (its targets are read live)
  const [running, setRunning] = useState(null);

  // new filters: a new list, nothing picked (adjusted during render)
  const [seenKey, setSeenKey] = useState(resetKey);
  if (seenKey !== resetKey) {
    setSeenKey(resetKey);
    setPicked(new Set());
  }

  const selectable = rows.filter(canBulkSelect);
  const selected = selectable.filter((row) => picked.has(row.serial_number));
  const full = selected.length >= BULK_MAX;
  const actions = bulkActions(selected, statusLabel);

  // the serials that can be picked now: a booking that left the list never holds one of the BULK_MAX places
  const available = new Set(selectable.map((row) => row.serial_number));
  const toggle = (serial) => setPicked((current) => togglePick(current, serial, available));

  // "all": the first BULK_MAX bookings that can be picked; once they all are, it clears
  const selectableSerials = selectable.map((row) => row.serial_number);
  const allPicked = selectableSerials.length > 0 && selectableSerials.slice(0, BULK_MAX).every((serial) => picked.has(serial));
  const toggleAll = () => setPicked((current) => pickAll(current, selectableSerials));

  const select = (row) => {
    if (!canBulkSelect(row)) return undefined;
    const checked = picked.has(row.serial_number);
    return {
      checked,
      disabled: !checked && full,
      tip: !checked && full ? `אפשר לבחור עד ${BULK_MAX} קריאות בפעולה אחת` : undefined,
      onChange: () => toggle(row.serial_number),
    };
  };

  const bar = selectable.length ? (
    <BulkBar
      count={selected.length}
      allPicked={allPicked}
      onToggleAll={toggleAll}
      actions={actions}
      onAction={(action) => setRunning(action)}
      onClear={() => setPicked(new Set())}
    />
  ) : null;

  // the bookings the running move goes to, as the list has them now (they leave the pick as they move)
  const liveTargets = running ? actions.find((action) => action.status_id === running.status_id)?.targets ?? [] : [];
  const dialog = running ? (
    <BulkActionDialog
      bookings={liveTargets}
      pickedCount={selected.length}
      decideMany={decideMany}
      action={running}
      onClose={() => setRunning(null)}
      onFinished={(moved) =>
        setPicked((current) => {
          const next = new Set(current);
          for (const serial of moved) next.delete(serial);
          return next;
        })
      }
    />
  ) : null;

  return { bar, dialog, select };
}

/**
 * The line above the list: pick all, how many are picked, the moves they offer (each with how many of the picked
 * bookings it applies to, when not all), and clearing the pick. The moves rise in one after another as the first booking
 * is picked, and fade away together when the pick is cleared; the bar's height glides (SmoothSize), so the list under it
 * moves smoothly instead of jumping, and its label cross-fades.
 */
function BulkBar({ count, allPicked, onToggleAll, actions, onAction, onClear }) {
  const presence = usePresence(count > 0, ACTIONS_EXIT_MS);
  // while folding away the pick is already empty: the last moves stay on screen until they are gone
  const shown = useRef({ actions, count });
  if (count > 0) shown.current = { actions, count };
  const { actions: visible, count: visibleCount } = shown.current;

  return (
    <SmoothSize className="bulk-bar-wrap">
    <div className={`bulk-bar-row${count ? ' active' : ''}`}>
      {/* some picked: the box shows a dash */}
      <Checkbox className="bulk-all" checked={allPicked} indeterminate={count > 0 && !allPicked} onChange={onToggleAll}>
        <AnimatedText>{count ? `${count} נבחרו` : 'בחירת קריאות לפעולה משותפת'}</AnimatedText>
        {count >= BULK_MAX ? <span className="small muted"> (המקסימום בפעולה אחת)</span> : null}
      </Checkbox>
      {presence.mounted ? (
        <div className={`bulk-actions${presence.closing ? ' closing' : ''}`}>
          {visible.length ? (
            visible.map((one, index) => (
              <BulkActionButton key={one.status_id} index={index} action={one} picked={visibleCount} onClick={() => onAction(one)} />
            ))
          ) : (
            <span className="small muted">אין פעולה שאפשר לבצע יחד על הקריאות שנבחרו.</span>
          )}
          <span className="grow" />
          <Button size="sm" variant="ghost" onClick={onClear}>
            ביטול בחירה
          </Button>
        </div>
      ) : null}
    </div>
    </SmoothSize>
  );
}

/** One move of the bar: it rises in when it first appears (after the ones before it), and says how many it applies to. */
function BulkActionButton({ action, index, picked, onClick }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const reduced = prefersReducedMotion();
    const enter = element.animate(
      reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(6px) scale(.96)' }, { opacity: 1, transform: 'none' }],
      { duration: 220, delay: reduced ? 0 : Math.min(index, 6) * 40, easing: EASE_OUT, fill: 'backwards' },
    );
    return () => enter.cancel();
    // only when the button first appears, not each time the pick changes
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const partial = action.targets.length < picked;
  return (
    <span ref={ref} className="bulk-action">
      <Button
        size="sm"
        variant={actionVariant(action)}
        data-tip={partial ? `חל על ${action.targets.length} מתוך ${picked} הקריאות שנבחרו` : undefined}
        onClick={onClick}
      >
        {action.label}
        {partial ? <span className="bulk-count">{action.targets.length}</span> : null}
      </Button>
    </span>
  );
}

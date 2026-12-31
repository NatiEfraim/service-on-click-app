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
import { BULK_MAX, bulkActions, canBulkSelect, lackingText, pickAll, togglePick } from './bulk';
import { BulkActionDialog } from './BulkActionDialog';

const ACTIONS_EXIT_MS = 200;

export function useBulkActions(rows, resetKey, { decideMany } = {}) {
  const { statusLabel } = useSession();
  const [picked, setPicked] = useState(() => new Set());
  const [running, setRunning] = useState(null);

  const [seenKey, setSeenKey] = useState(resetKey);
  if (seenKey !== resetKey) {
    setSeenKey(resetKey);
    setPicked(new Set());
  }

  const selectable = rows.filter(canBulkSelect);
  const selected = selectable.filter((row) => picked.has(row.serial_number));
  const full = selected.length >= BULK_MAX;
  const actions = bulkActions(selected, statusLabel);

  const available = new Set(selectable.map((row) => row.serial_number));
  const toggle = (serial) => setPicked((current) => togglePick(current, serial, available));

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

  const live = running ? actions.find((action) => action.key === running.key) : null;
  const dialog = running ? (
    <BulkActionDialog
      bookings={live?.targets ?? []}
      pickedCount={selected.length}
      lacking={live?.lacking ?? 0}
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

function BulkBar({ count, allPicked, onToggleAll, actions, onAction, onClear }) {
  const presence = usePresence(count > 0, ACTIONS_EXIT_MS);
  const [shown, setShown] = useState({ actions, count });
  if (count > 0 && (shown.actions !== actions || shown.count !== count)) setShown({ actions, count });
  const { actions: visible, count: visibleCount } = count > 0 ? { actions, count } : shown;

  return (
    <SmoothSize className="bulk-bar-wrap">
    <div className={`bulk-bar-row${count ? ' active' : ''}`}>
      <Checkbox className="bulk-all" checked={allPicked} indeterminate={count > 0 && !allPicked} onChange={onToggleAll}>
        <AnimatedText>{count ? `${count} נבחרו` : 'בחירת קריאות לפעולה משותפת'}</AnimatedText>
        {count >= BULK_MAX ? <span className="small muted"> (המקסימום בפעולה אחת)</span> : null}
      </Checkbox>
      {presence.mounted ? (
        <div className={`bulk-actions${presence.closing ? ' closing' : ''}`}>
          {visible.length ? (
            visible.map((one, index) => (
              <BulkActionButton key={one.key} index={index} action={one} picked={visibleCount} onClick={() => onAction(one)} />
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
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fits = action.targets.length;
  const partial = fits > 0 && fits < picked;
  const tips = [partial ? `חל על ${fits} מתוך ${picked} הקריאות שנבחרו` : '', action.lacking ? lackingText(action.lacking) : ''].filter(Boolean);
  return (
    <span ref={ref} className="bulk-action">
      <Button
        size="sm"
        variant={actionVariant(action)}
        disabled={!fits}
        data-tip={tips.join('. ') || undefined}
        onClick={onClick}
      >
        {action.label}
        {partial ? <span className="bulk-count">{fits}</span> : null}
      </Button>
    </span>
  );
}

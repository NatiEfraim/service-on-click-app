'use client';

import { useLayoutEffect, useRef } from 'react';
import { Chip } from '@/components/ui/Chips';
import { EASE_OUT, prefersReducedMotion } from '@/lib/motion';

const GLIDE_MS = 220;

function chipClass(chip) {
  if (chip.leaving) return 'ppl-chip-out';
  if (chip.entering) return chip.twin ? 'ppl-chip-in-b' : 'ppl-chip-in';
  return 'ppl-chip';
}

// One row's role chips. While the row is live (a save just changed it, see useRoleChipMotion) every chip that stays
// glides from where it stood to where it stands now (FLIP), a chip whose label changed grows or shrinks to its new
// width, and a leaving chip collapses from its measured width (--w), so nothing beside it jumps.
export function RoleChips({ chips, live }) {
  const els = useRef(new Map());
  const rects = useRef(new Map());

  useLayoutEffect(() => {
    const next = new Map();
    for (const [key, el] of els.current) next.set(key, el.getBoundingClientRect());
    const prev = rects.current;
    // a leaving chip collapses from the width it had before it started leaving (set before paint)
    for (const chip of chips) {
      const width = chip.leaving && prev.get(chip.key)?.width;
      if (width && !els.current.get(chip.key)?.style.getPropertyValue('--w')) els.current.get(chip.key).style.setProperty('--w', `${width}px`);
    }
    rects.current = next;
    if (!live || prefersReducedMotion()) return;
    for (const chip of chips) {
      const el = els.current.get(chip.key);
      const from = prev.get(chip.key);
      const to = next.get(chip.key);
      if (!el || !from || !to || chip.leaving) continue;
      const dx = from.left - to.left;
      const dy = from.top - to.top;
      const frames = [];
      if (Math.abs(dx) >= 0.5 || Math.abs(dy) >= 0.5) frames.push({ translate: `${dx}px ${dy}px` }, { translate: '0 0' });
      if (frames.length) el.animate(frames, { duration: GLIDE_MS, easing: EASE_OUT });
      if (chip.entering && Math.abs(from.width - to.width) >= 0.5)
        el.animate([{ inlineSize: `${from.width}px`, overflow: 'clip' }, { inlineSize: `${to.width}px`, overflow: 'clip' }], { duration: GLIDE_MS, easing: EASE_OUT });
    }
    // no cleanup: a re-render mid-glide (the leaving chip dropping out) must not cut the glide short
  });

  return (
    <div className="ppl-roles">
      {chips.map((chip) => {
        return (
          <span
            key={chip.key}
            ref={(el) => (el ? els.current.set(chip.key, el) : els.current.delete(chip.key))}
            className={chipClass(chip)}
            aria-hidden={chip.leaving || undefined}
          >
            <Chip tone={chip.tone} title={chip.title}>
              {chip.label}
            </Chip>
          </span>
        );
      })}
      {chips.length === 0 ? <span className="muted small">ללא תפקיד</span> : null}
    </div>
  );
}

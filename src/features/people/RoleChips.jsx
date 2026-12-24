"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Chip } from "@/components/ui/Chips";
import { useSmoothHeight } from "@/components/ui/SmoothSize";
import { Spinner } from "@/components/ui/Spinner";
import { EASE_OUT, prefersReducedMotion } from "@/lib/motion";
import { usePendingRoles } from "./recentlySaved";
import {
  REVEAL_MS,
  REVEAL_SPREAD_MS,
  REVEAL_STEP_MS,
  usePendingHold,
} from "./usePendingHold";

const GLIDE_MS = 220;

function chipClass(chip) {
  if (chip.leaving) return "ppl-chip-out";
  if (chip.entering) return chip.twin ? "ppl-chip-in-b" : "ppl-chip-in";
  return "ppl-chip";
}

// the painted opacity of each chip, by key (a chip that stays fades up from here; a new chip from 0)
function opacitiesOf(els) {
  return new Map(
    [...els].map(([key, el]) => [key, getComputedStyle(el).opacity]),
  );
}

const signature = (chips) =>
  chips
    .filter((chip) => !chip.leaving)
    .map((chip) => `${chip.key}=${chip.label}`)
    .join("|");

// One row's role chips. While the row is live (a save just changed it, see useRoleChipMotion) every chip that stays
// glides from where it stood to where it stands now (FLIP), a chip whose label changed grows or shrinks to its new
// width, and a leaving chip collapses from its measured width (--w), so nothing beside it jumps.
// glide (the save batch while live, else null): the chip box is the one owner of the row's height change. It glides
// from its old height to its settled height (leaving chips left out) in one motion; the <tr> follows it, as the row is
// as tall as its tallest cell, and the rows below slide with it.
// uuid: while that user's save is pending (recentlySaved) the old chips stay in place, dimmed, under a spinner (after a
// short flash guard); the new chips wait until the spinner is gone, then the row glides once and every chip fades in.
export function RoleChips({ uuid, chips, live, glide = null }) {
  const box = useRef(null);
  // the chip elements, in a state-held box (not a ref) so the reveal can read what is on screen during render
  const [dom] = useState(() => ({ els: new Map() }));
  const rects = useRef(new Map());

  const pending = usePendingRoles(uuid);
  const { spinner, closing, busy } = usePendingHold(pending);
  // the chips on screen when the wait began, shown until it is over; then, if they changed, the reveal of that batch
  const [frozen, setFrozen] = useState(null);
  const [revealed, setRevealed] = useState({ batch: null, n: 0 });
  if (busy && !frozen) setFrozen(chips);
  // when the wait ends, read each chip's opacity as painted right now (dimmed, or mid-dim on a fast path): the first
  // keyframe of its reveal. Taken only at this moment, so no record from an earlier wait can apply later.
  if (!busy && frozen) {
    setFrozen(null);
    if (glide !== null && signature(frozen) !== signature(chips))
      setRevealed({
        batch: glide,
        n: revealed.n + 1,
        from: opacitiesOf(dom.els),
      });
  }
  const revealing = glide !== null && revealed.batch === glide;
  const shown =
    frozen ?? (revealing ? chips.filter((chip) => !chip.leaving) : chips);

  useSmoothHeight(box, busy ? null : glide, {
    track: true,
    except: ".ppl-chip-out",
  });

  useLayoutEffect(() => {
    // chip places relative to the box, so the box itself moving (the row glide, a row above changing) is no chip move
    const origin = box.current.getBoundingClientRect();
    const next = new Map();
    for (const [key, el] of dom.els) {
      const rect = el.getBoundingClientRect();
      next.set(key, {
        left: rect.left - origin.left,
        top: rect.top - origin.top,
        width: rect.width,
      });
    }
    const prev = rects.current;
    // a leaving chip collapses from the width it had before it started leaving (set before paint)
    for (const chip of shown) {
      const width = chip.leaving && prev.get(chip.key)?.width;
      if (width && !dom.els.get(chip.key)?.style.getPropertyValue("--w"))
        dom.els.get(chip.key).style.setProperty("--w", `${width}px`);
    }
    rects.current = next;
    if (!live || busy || revealing || prefersReducedMotion()) return;
    for (const chip of shown) {
      const el = dom.els.get(chip.key);
      const from = prev.get(chip.key);
      const to = next.get(chip.key);
      if (!el || !from || !to || chip.leaving) continue;
      const dx = from.left - to.left;
      const dy = from.top - to.top;
      const frames = [];
      if (Math.abs(dx) >= 0.5 || Math.abs(dy) >= 0.5)
        frames.push({ translate: `${dx}px ${dy}px` }, { translate: "0 0" });
      if (frames.length)
        el.animate(frames, { duration: GLIDE_MS, easing: EASE_OUT });
      if (chip.entering && Math.abs(from.width - to.width) >= 0.5)
        el.animate(
          [
            { inlineSize: `${from.width}px`, overflow: "clip" },
            { inlineSize: `${to.width}px`, overflow: "clip" },
          ],
          { duration: GLIDE_MS, easing: EASE_OUT },
        );
    }
    // no cleanup: a re-render mid-glide (the leaving chip dropping out) must not cut the glide short
  });

  // the reveal: opacity and transform only, so the row glide measures the real layout. A chip still fading from an
  // earlier reveal keeps going (no restart from 0, no flicker). Reduced motion: opacity only, all at once.
  const { n, from: before } = revealed;
  useLayoutEffect(() => {
    if (!n) return;
    const reduce = prefersReducedMotion();
    [...dom.els].forEach(([key, el], index) => {
      if (
        el
          .getAnimations()
          .some(
            (animation) =>
              animation.id === "ppl-reveal" &&
              animation.playState === "running",
          )
      )
        return;
      // a chip that stays starts from its dimmed opacity, a new chip from 0
      const from = Number(before.get(key) ?? 0);
      const frames = reduce
        ? [{ opacity: from }, { opacity: 1 }]
        : [
            { opacity: from, transform: "scale(0.96)" },
            { opacity: 1, transform: "none" },
          ];
      const fade = el.animate(frames, {
        duration: REVEAL_MS,
        easing: EASE_OUT,
        delay: reduce ? 0 : Math.min(index * REVEAL_STEP_MS, REVEAL_SPREAD_MS),
        fill: "backwards",
      });
      fade.id = "ppl-reveal";
    });
  }, [n, before, dom.els]);

  return (
    <>
      <div
        ref={box}
        className="ppl-roles"
        aria-busy={busy || undefined}
        data-revealing={revealing || undefined}
      >
        {shown.map((chip) => {
          return (
            <span
              key={chip.key}
              ref={(el) =>
                el ? dom.els.set(chip.key, el) : dom.els.delete(chip.key)
              }
              className={frozen || revealing ? "ppl-chip" : chipClass(chip)}
              aria-hidden={busy || chip.leaving || undefined}
            >
              <Chip tone={chip.tone} title={chip.unit ? `${chip.unit} · ${chip.title}` : chip.title}>
                {chip.label}
              </Chip>
            </span>
          );
        })}
        {shown.length === 0 ? (
          <span className="muted small" aria-hidden={busy || undefined}>
            ללא תפקיד
          </span>
        ) : null}
        {spinner ? (
          <Spinner
            size={16}
            className={`ppl-roles-spin${closing ? " closing" : ""}`}
          />
        ) : null}
      </div>
      {/* one always-mounted polite live region, outside the aria-busy box so it is announced: says it once when the wait
        starts, empties when it ends */}
      <span className="sr-only" role="status" aria-live="polite">
        {pending ? "מעדכן תפקידים" : ""}
      </span>
    </>
  );
}

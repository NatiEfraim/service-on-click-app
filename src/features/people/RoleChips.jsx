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

export function RoleChips({ uuid, chips, live, glide = null }) {
  const box = useRef(null);
  const [dom] = useState(() => ({ els: new Map() }));
  const rects = useRef(new Map());

  const pending = usePendingRoles(uuid);
  const { spinner, closing, busy } = usePendingHold(pending);
  const [frozen, setFrozen] = useState(null);
  const [revealed, setRevealed] = useState({ batch: null, n: 0 });
  if (busy && !frozen) setFrozen(chips);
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
  });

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
      <span className="sr-only" role="status" aria-live="polite">
        {pending ? "מעדכן תפקידים" : ""}
      </span>
    </>
  );
}

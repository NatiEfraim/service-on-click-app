'use client';

import { useLayoutEffect } from 'react';
import { findTarget, isReconciling } from './reconcile';
import { FOCUSABLE } from '@/components/ui/overlay';
const NATIVE_PRESS = 'button, a[href], input, select, textarea, summary';
export const interactive = (step) => Boolean(step.click || step.until || step.free);

/** A press inside a click step's control that moves the step on. buttons: the control only holds buttons (a dialog's footer), so its empty area is not one. */
export const isPress = (step, control, node) => Boolean(step.click && control?.contains(node) && (!step.buttons || node.closest?.('button:not(:disabled), a[href]')));

const TYPING = 'input, textarea, [contenteditable="true"]';
/** A key held down repeats: one press moves one step, so the repeats press nothing (they still type in a field). */
export const heldPress = (event) => Boolean(event.repeat && (event.key === 'Enter' || event.key === ' ') && !event.target?.matches?.(TYPING));

/** The tour's own button that takes the focus: the one that moves on, else the first in the bubble. */
export const tourButton = (tour) => tour?.querySelector('.tour-bubble [data-tour-main]:not(:disabled)') ?? tour?.querySelector('.tour-bubble button:not(:disabled)') ?? null;

export function allowedTarget(node, target, tour) {
  return Boolean(node?.nodeType === 1 && (tour?.querySelector('.tour-bubble')?.contains(node) || tour?.querySelector('.tour-banner')?.contains(node) || target?.contains(node)));
}

/**
 * Inert sibling branches, including newly mounted portals; keep only this step's control and tour controls live.
 * Only branches that were not inert already are touched, and each is marked, so giving them back never undoes an
 * inert another component set.
 */
export function isolateBranches(root, allowed, marked) {
  for (const child of root.children) {
    if (allowed.includes(child)) continue;
    if (allowed.some((node) => child.contains(node))) isolateBranches(child, allowed, marked);
    else if (!child.inert) {
      child.inert = true;
      child.setAttribute('data-tour-inert', '');
      marked.add(child);
    }
  }
}

/** Gives back what the tour made inert: only nodes it still marks, and only those not wanted inert now (keep). */
export function releaseBranches(marked, keep = new Set()) {
  for (const node of [...marked]) {
    if (keep.has(node)) continue;
    marked.delete(node);
    if (node.hasAttribute?.('data-tour-inert')) {
      node.removeAttribute('data-tour-inert');
      node.inert = false;
    }
  }
}

export function useTourInput({ tourRef, selector, step, ready, onExit, onClick }) {
  useLayoutEffect(() => {
    const tour = tourRef.current;
    const marked = new Set();
    const restore = () => releaseBranches(marked);
    const target = () => ready && interactive(step) ? (findTarget(selector) ?? document.querySelector(selector)) : null;
    // re-run on every page change: newly mounted branches go inert, branches now holding the control come back
    const isolate = () => {
      const allowed = [tour, target()].filter(Boolean);
      releaseBranches(marked, new Set([...marked].filter((node) => !allowed.some((item) => node.contains(item)))));
      isolateBranches(document.body, allowed, marked);
    };
    const items = () => {
      const control = target();
      return [...new Set([...(control?.matches(FOCUSABLE) ? [control] : []), ...(control?.querySelectorAll(FOCUSABLE) ?? []), ...tour.querySelectorAll(FOCUSABLE)])]
        .filter((node) => !node.closest('[inert], [hidden]') && node.getClientRects().length && !node.disabled);
    };
    const block = (event) => { event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation(); };
    const pointer = (event) => {
      if (isReconciling()) return;
      if (!allowedTarget(event.target, target(), tour)) return block(event);
      if (event.type === 'click' && isPress(step, target(), event.target)) onClick();
    };
    const keyboard = (event) => {
      if (isReconciling() || event.tutorialReconcile) return;
      if (event.key === 'Escape') { block(event); if (event.type === 'keydown') onExit(false); return; }
      if (event.key === 'Tab') {
        block(event);
        if (event.type !== 'keydown') return;
        const list = items();
        const at = list.indexOf(document.activeElement);
        list[(at + (event.shiftKey ? -1 : 1) + list.length) % list.length]?.focus({ preventScroll: true });
        return;
      }
      if (!allowedTarget(event.target, target(), tour) || event.ctrlKey || event.metaKey || event.altKey) return block(event);
      if (heldPress(event)) return block(event);
      // Enter / Space on a spotlit control that is not a real button (a table row, a card) presses it
      const control = target();
      if (step.click && event.type === 'keydown' && (event.key === 'Enter' || event.key === ' ') && control && document.activeElement === control && !control.matches(NATIVE_PRESS)) {
        block(event);
        control.click();
      }
    };
    let focusing = false;
    const focus = (event) => {
      if (focusing || isReconciling() || allowedTarget(event.target, target(), tour)) return;
      event.stopImmediatePropagation();
      focusing = true;
      tourButton(tour)?.focus({ preventScroll: true });
      focusing = false;
    };
    isolate();
    const observer = new MutationObserver(isolate);
    observer.observe(document.body, { childList: true, subtree: true });
    const pointers = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'auxclick', 'touchstart'];
    pointers.forEach((name) => window.addEventListener(name, pointer, { capture: true, passive: false }));
    ['keydown', 'keyup', 'keypress'].forEach((name) => window.addEventListener(name, keyboard, true));
    window.addEventListener('focusin', focus, true);
    return () => {
      observer.disconnect(); restore();
      pointers.forEach((name) => window.removeEventListener(name, pointer, true));
      ['keydown', 'keyup', 'keypress'].forEach((name) => window.removeEventListener(name, keyboard, true));
      window.removeEventListener('focusin', focus, true);
    };
  }, [tourRef, selector, step, ready, onExit, onClick]);
}

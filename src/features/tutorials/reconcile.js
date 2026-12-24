import { TUTORIAL_ID_MARK } from '@/lib/tutorialMode';

/*
 * Bringing the real page to the state a tutorial step expects: the route (with the query that opens a drawer), and no
 * dialog left open unless the step works inside one.
 */

/** The route a step expects: its own `route`, else the nearest earlier step's (null: any). */
export function routeAt(steps, index) {
  for (let i = index; i >= 0; i -= 1) {
    if (steps[i].keepRoute) return null;
    if (steps[i].route) return steps[i].route;
  }
  return null;
}

/** A route without the tutorial's dummy ids in its query (booking=<dummy id>): where a tour may return to. */
export function realRoute(route) {
  const url = new URL(route, 'http://x');
  for (const [key, value] of [...url.searchParams.entries()]) if (value.toLowerCase().startsWith(TUTORIAL_ID_MARK)) url.searchParams.delete(key);
  const query = url.searchParams.toString();
  return url.pathname + (query ? '?' + query : '') + url.hash;
}

/** Same path and the same query, in any order. */
export function sameRoute(current, expected) {
  const a = new URL(current, 'http://x');
  const b = new URL(expected, 'http://x');
  if (a.pathname !== b.pathname) return false;
  const sorted = (url) => [...url.searchParams.entries()].map(([key, value]) => `${key}=${value}`).sort().join('&');
  return sorted(a) === sorted(b);
}

/**
 * The step to show when moving back from `index`: a step that works inside something an earlier click opened (`after`:
 * a dialog, the summary of a form) is passed over to the click that opens it.
 */
export function backFrom(steps, index) {
  let next = Math.max(0, index - 1);
  while (next > 0 && steps[next].after) next -= 1;
  return next;
}

/**
 * Whether going from step `from` back to `to` has anything to undo in the dummy data: only a press can have changed
 * it. Going back over steps that are only read leaves the data, and actions still waiting to run, alone.
 */
export const undoNeeded = (steps, from, to) => steps.slice(to, from).some((step) => step.click);

/** The step to fall back to when a step's state is gone (its dialog closed): the nearest earlier step that opens it. */
export function openerOf(steps, index) {
  let next = index;
  while (next > 0 && steps[next].after) next -= 1;
  return next;
}

// the tour's own presses on the page (closing a dialog, leaving a summary) pass the input guard
let acting = false;
export const isReconciling = () => acting;
export function tourAction(action) {
  acting = true;
  try {
    return action();
  } finally {
    acting = false;
  }
}

// a closing dialog or drawer leaves an inert copy of itself for its exit animation (useExitGhost): never a target
const GHOST = '.modal[aria-hidden="true"], .drawer[aria-hidden="true"]';
const OPEN_DIALOG = '.modal:not([aria-hidden="true"])';

/** The element a step points at: the first match that is really on screen (not folded to nothing, not on its way out). */
export function findTarget(selector, doc = document) {
  if (!selector) return null;
  for (const node of doc.querySelectorAll(selector)) {
    const rect = node.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && !node.closest(GHOST)) return node;
  }
  return null;
}

/** The page is where the step works: its route is on, and no dialog of an earlier step is still open over it. */
export function pageReady(steps, index, here, doc = document) {
  const route = routeAt(steps, index);
  if (route && !sameRoute(here, route)) return false;
  return Boolean(steps[index].modal) || !doc.querySelector(OPEN_DIALOG);
}

const DISCARD = 'סגירה בלי שמירה';

/**
 * Closes the dialogs on the page, the top one first: a form's "close without saving?" is answered yes, any other
 * question no; a form dialog through its cancel button, anything else through Escape (marked, so the tour itself does
 * not take it as "exit"). Resolves when none is left (or after a few rounds).
 */
export async function closeOverlays(doc = document, rounds = 10) {
  for (let round = 0; round < rounds; round += 1) {
    const top = [...doc.querySelectorAll(OPEN_DIALOG)].at(-1);
    if (!top) return true;
    const confirmOk = top.querySelector('[data-tour="confirm-ok"]');
    const cancel = top.querySelector('[data-tour="confirm-cancel"], [data-tour="dialog-cancel"]');
    if (confirmOk && top.textContent.includes(DISCARD)) tourAction(() => confirmOk.click());
    else if (cancel && !cancel.disabled) tourAction(() => cancel.click());
    else {
      const init = { key: 'Escape', bubbles: true, cancelable: true };
      const event = typeof KeyboardEvent === 'function' ? new KeyboardEvent('keydown', init) : Object.assign(new Event('keydown', init), { key: 'Escape' });
      event.tutorialReconcile = true;
      tourAction(() => top.dispatchEvent(event));
    }
    await new Promise((resolve) => setTimeout(resolve, 80));
  }
  return !doc.querySelector(OPEN_DIALOG);
}

/**
 * Ends a tour. Whatever fails on the way (closing a dialog, giving the real data back), the later parts still run and
 * done() always does: a tour that cannot end would leave the page covered. The overlay stays in full view while the
 * real data comes back (a slow write may hold it), and only then fades, over the page being returned to.
 */
export async function endTour({ demo, fade, closeDialogs, leave, goBack, done, onError = () => {} }) {
  const attempt = async (part) => {
    try {
      await part();
    } catch (error) {
      onError(error);
    }
  };
  try {
    if (!demo) return void (await attempt(fade));
    await attempt(closeDialogs);
    await attempt(leave); // real mode first, so the page returned to reads real data
    await attempt(goBack); // the page returned to takes its place under the cover, which only then fades
    await attempt(fade);
  } finally {
    done();
  }
}

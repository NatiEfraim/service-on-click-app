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

const DISCARD = 'סגירה בלי שמירה';

/**
 * Closes the dialogs on the page, the top one first: a form's "close without saving?" is answered yes, any other
 * question no; a form dialog through its cancel button, anything else through Escape (marked, so the tour itself does
 * not take it as "exit"). Resolves when none is left (or after a few rounds).
 */
export async function closeOverlays(doc = document, rounds = 10) {
  for (let round = 0; round < rounds; round += 1) {
    const top = [...doc.querySelectorAll('.modal')].at(-1);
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
  return !doc.querySelector('.modal');
}

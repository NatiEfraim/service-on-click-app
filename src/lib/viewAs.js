// VIEW-AS DISABLED for production (2026-12-07): commented out, not deleted. To bring it back, uncomment every "VIEW-AS DISABLED" block.
// Nothing imports this file while it is off.

// // "תצוגה כ…": a commander looks at the site as one of the roles under them. The server does all the narrowing, from
// // the X-View-As header on every request; the browser only remembers which view this tab is in (sessionStorage, so a
// // new tab or a closed browser starts as the person themselves) and adds the header. Nothing is saved while it is on.

// const STORE_KEY = 'soc:view-as';
// export const VIEW_AS_HEADER = 'X-View-As';

// const storage = () => (typeof window === 'undefined' ? null : window.sessionStorage);

// // { role: 'approver', types: [1, 3] } or null
// export function readViewAs() {
//   try {
//     const view = JSON.parse(storage()?.getItem(STORE_KEY) ?? 'null');
//     return view?.role && Array.isArray(view.types) && view.types.length ? view : null;
//   } catch {
//     return null;
//   }
// }

// export const viewAsHeader = (view) => (view ? `role=${view.role};types=${[...view.types].sort((a, b) => a - b).join(',')}` : null);

// // Every screen, count and cached answer belongs to who is looking, so a change of view starts the site afresh
// function restart() {
//   window.location.assign('/');
// }

// export function startViewAs(role, types) {
//   storage()?.setItem(STORE_KEY, JSON.stringify({ role, types }));
//   restart();
// }

// export function endViewAs({ reload = true } = {}) {
//   storage()?.removeItem(STORE_KEY);
//   if (reload) restart();
// }

export {};

const STORE_KEY = 'soc:view-as';
export const VIEW_AS_HEADER = 'X-View-As';

const storage = () => (typeof window === 'undefined' ? null : window.sessionStorage);

export function readViewAs() {
  try {
    const view = JSON.parse(storage()?.getItem(STORE_KEY) ?? 'null');
    return view?.role && Array.isArray(view.types) && view.types.length ? view : null;
  } catch {
    return null;
  }
}

export const viewAsHeader = (view) => (view ? `role=${view.role};types=${[...view.types].sort((a, b) => a - b).join(',')}` : null);

function restart() {
  window.location.assign('/');
}

export function startViewAs(role, types) {
  storage()?.setItem(STORE_KEY, JSON.stringify({ role, types }));
  restart();
}

export function endViewAs({ reload = true } = {}) {
  storage()?.removeItem(STORE_KEY);
  if (reload) restart();
}

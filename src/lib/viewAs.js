import { routeRoleLabel } from '@/lib/routeTypes';
import { topicOf } from '@/lib/topicTypes';

const STORE_KEY = 'soc:view-as';
export const VIEW_AS_HEADER = 'X-View-As';

const SYSTEM_ORDER = [null, 'infosec', 'ict'];

const roleWord = (role, typeId, servedLabel, catalog) => String(routeRoleLabel(role, typeId, catalog) ?? servedLabel ?? role).trim();

const choiceRank = (choice) => (choice.role === 'user' ? SYSTEM_ORDER.length : SYSTEM_ORDER.indexOf(topicOf(choice.types[0])));

export function viewAsChoices(options, catalog, typeName) {
  const choices = options.flatMap((option) => {
    const byWord = new Map();
    for (const id of option.types) {
      const word = roleWord(option.role, id, option.label, catalog);
      byWord.set(word, [...(byWord.get(word) ?? []), id]);
    }
    return [...byWord].map(([label, types]) => ({ key: `${option.role}:${types.join(',')}`, role: option.role, label, types }));
  });
  const named = (label) => choices.filter((choice) => choice.label === label).length;
  return [...choices]
    .sort((a, b) => choiceRank(a) - choiceRank(b))
    .map((choice) => (named(choice.label) > 1 ? { ...choice, label: `${choice.label} · ${choice.types.map((id) => typeName(id)).join(', ')}` } : choice));
}

export function viewAsStart(choices, view) {
  const own = view ? choices.find((choice) => choice.role === view.role && view.types.some((id) => choice.types.includes(id))) : null;
  if (own) return { key: own.key, types: view.types.filter((id) => own.types.includes(id)) };
  return { key: choices[0]?.key, types: choices[0]?.types ?? [] };
}

export const viewAsRoleLabel = (view, catalog) => [...new Set(view.types.map((id) => roleWord(view.role, id, view.role_label, catalog)))].join(' / ');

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
  // Reload to discard queries and mounted UI belonging to the previous permission scope.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign('/');
}

export function startViewAs(role, types) {
  storage()?.setItem(STORE_KEY, JSON.stringify({ role, types }));
  restart();
}

export function endViewAs({ reload = true } = {}) {
  try {
    storage()?.removeItem(STORE_KEY);
  } catch {
    // Blocked storage must not prevent signing out or returning to the home page.
  }
  if (reload) restart();
}

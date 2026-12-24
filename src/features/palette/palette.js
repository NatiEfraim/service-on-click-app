import { buildNav, hasOwnQueue } from '@/lib/nav';

const GROUPS = [
  { id: 'open', label: 'פתיחה לפי מספר' },
  { id: 'recent', label: 'נצפו לאחרונה' },
  { id: 'requests', label: 'קריאות' },
  { id: 'actions', label: 'פעולות מהירות' },
  { id: 'views', label: 'תצוגות שמורות' },
  { id: 'screens', label: 'מסכים' },
];

const GROUP_LIMIT = 6;

const MARKS = /[֑-ׇ]/g;

export function normalize(text) {
  return String(text ?? '').replace(MARKS, '').replace(/["'׳״]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function typedSerial(text) {
  const digits = String(text ?? '').replace(/\s+/g, '');
  return /^\d{1,9}$/.test(digits) ? digits : null;
}

export function scoreMatch(item, query) {
  if (item.always) return 1000;
  const words = normalize(query).split(' ').filter(Boolean);
  if (!words.length) return 1;
  const label = normalize(item.label);
  const extra = normalize([item.hint, ...(item.keywords ?? [])].filter(Boolean).join(' '));
  const labelWords = label.split(' ');
  let score = 0;
  for (const word of words) {
    if (label === word) score += 100;
    else if (label.startsWith(word)) score += 80;
    else if (labelWords.some((part) => part.startsWith(word))) score += 60;
    else if (label.includes(word)) score += 40;
    else if (extra.includes(word)) score += 15;
    else return 0;
  }
  return score + Math.max(0, 20 - label.length / 4);
}

export function rankItems(items, query, limit = GROUP_LIMIT) {
  const scored = items
    .map((item, index) => ({ item, index, score: scoreMatch(item, query) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index);
  return GROUPS.map((group) => ({
    ...group,
    items: scored.filter((entry) => entry.item.group === group.id).slice(0, limit).map((entry) => entry.item),
  })).filter((group) => group.items.length > 0);
}

export const flatten = (groups) => groups.flatMap((group) => group.items);

export function screenItems(me) {
  return buildNav(me).filter((entry) => entry.kind !== 'action').flatMap((entry) =>
    entry.kind === 'group'
      ? entry.items.map((item) => ({ id: `screen:${item.id}`, group: 'screens', label: item.label, hint: entry.label, keywords: [item.description], href: item.href }))
      : [{ id: `screen:${entry.id}`, group: 'screens', label: entry.label, href: entry.href }],
  );
}

export function actionItems(me) {
  const mine = hasOwnQueue(me);
  return [
    mine ? { id: 'action:mine', label: 'קריאות ממתינות לטיפולי', keywords: ['שלי', 'ממתינות'], href: '/requests?view=mine&sort=stage_age_hours&dir=desc' } : null,
    { id: 'action:open', label: 'קריאות פתוחות', href: '/requests?view=open' },
    { id: 'action:overdue', label: 'קריאות חורגות מיעד', keywords: ['איחור', 'יעד'], href: '/requests?view=overdue' },
    { id: 'action:decide', label: 'קריאות דורשות הכרעה', keywords: ['התנגשות', 'סנכרון'], href: '/requests?view=decide' },
    { id: 'action:stale', label: 'קריאות שממתינות הכי הרבה זמן', keywords: ['ותיקות', 'ישנות'], href: '/requests?view=open&sort=stage_age_hours&dir=desc' },
    { id: 'action:all', label: 'כל הקריאות', href: '/requests?view=all' },
  ]
    .filter(Boolean)
    .map((item) => ({ ...item, group: 'actions' }));
}

export function savedViewItems(views) {
  return views.map((view) => ({ id: `view:${view.key}`, group: 'views', label: view.name, keywords: ['תצוגה'], href: view.query ? `/requests?${view.query}` : '/requests' }));
}

export function recentItems(recent) {
  return recent.map((entry) => ({
    id: `recent:${entry.key}`,
    group: 'recent',
    label: entry.title || `קריאה ${entry.serial}`,
    hint: [entry.type, entry.serial].filter(Boolean).join(' · '),
    keywords: [entry.serial],
    bookingKey: entry.key,
    serial: entry.serial,
    typeId: entry.typeId,
    at: entry.at,
  }));
}

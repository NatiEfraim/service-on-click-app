import { OPEN_STATUS_IDS } from '@/lib/api/endpoints';
import { parseServerDate } from '@/lib/format';
import { counterOf } from './requesterData';

// Filtering and sorting for the requester's own request list (buckets, search, sort orders).

export const BUCKETS = [
  { id: 'open', label: 'קריאות פתוחות' },
  { id: 'action', label: 'נדרשת פעולה ממך' },
  { id: 'handling', label: 'בטיפול אצל גורם' },
  { id: 'done', label: 'הושלמו' },
];
export const inBucket = (row, bucket) => (bucket === 'open' ? ['action', 'handling'].includes(counterOf(row)) : counterOf(row) === bucket);

export const statusNameOf = (row) => row.statusName;

export const isOpen = (row) => OPEN_STATUS_IDS.includes(row.statusId);

export const matches = (row, query) => {
  const text = `${row.serial ?? ''} ${row.typeName ?? ''}`.toLocaleLowerCase('he');
  return query.toLocaleLowerCase('he').split(/\s+/).filter(Boolean).every((term) => text.includes(term));
};

export function dayOf(value) {
  const text = String(value ?? '');
  const dmy = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})/.exec(text);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  const iso = /^(\d{4}-\d{2}-\d{2})/.exec(text);
  return iso ? iso[1] : '';
}

const openedMs = (row) => (row.createdAt ? parseServerDate(row.createdAt).getTime() || 0 : 0);

export const byOpened = (a, b) => openedMs(a) - openedMs(b) || String(a.serial).localeCompare(String(b.serial), undefined, { numeric: true });

export const SORTS = [
  { value: 'new', label: 'החדשות קודם', compare: (a, b) => byOpened(b, a) },
  { value: 'old', label: 'הישנות קודם', compare: byOpened },
  { value: 'type', label: 'לפי תחום', compare: (a, b) => (a.typeName ?? '').localeCompare(b.typeName ?? '', 'he') || byOpened(b, a) },
  { value: 'status', label: 'לפי סטטוס', compare: (a, b) => (statusNameOf(a) ?? '').localeCompare(statusNameOf(b) ?? '', 'he') || byOpened(b, a) },
];

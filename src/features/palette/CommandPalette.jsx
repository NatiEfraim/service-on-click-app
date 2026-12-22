'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { StatusChip } from '@/components/ui/Chips';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { SearchField } from '@/components/ui/SearchField';
import { useBookingDrawer } from '@/features/bookings/useBookingDrawer';
import { useBookingSearch } from '@/features/bookings/useBookingSearch';
import { useRecentBookings } from '@/features/bookings/useRecentBookings';
import { useSavedViews } from '@/features/requests/useSavedViews';
import { fmtAgo } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';
import { useSession } from '@/providers/SessionProvider';
import { actionItems, flatten, rankItems, recentItems, savedViewItems, screenItems, typedSerial } from './palette';
import { ownerLabel } from '@/lib/booking-owner';

const GROUP_ICON = { open: 'search', recent: 'eye', requests: 'file', actions: 'inbox', views: 'sliders', screens: 'layers' };

function requestItems(rows) {
  return rows.map((row) => ({
    id: `request:${row.uuid ?? row.serial_number}`,
    group: 'requests',
    always: true,
    label: ownerLabel(row) || `קריאה ${row.serial_number}`,
    hint: `${row.booking_type_label ?? ''} · ${row.serial_number}`,
    bookingKey: String(row.uuid ?? row.serial_number),
    typeId: row.booking_type_id,
    row,
  }));
}

/**
 * One search box over requests, screens, quick filtered lists, saved views and recently opened requests.
 * Opened from the keyboard many times a day, so it opens and closes with no motion.
 */
export function CommandPalette({ onClose }) {
  const { me } = useSession();
  const router = useRouter();
  const drawer = useBookingDrawer();
  const recent = useRecentBookings();
  const views = useSavedViews();
  const [text, setText] = useState('');
  const query = useDebounced(text.trim(), 200);
  const serial = typedSerial(text);
  const search = useBookingSearch(query, { enabled: !me.is_handler_only });
  const listId = useId();
  const listRef = useRef(null);

  const staticItems = useMemo(
    () => [...recentItems(recent.items), ...actionItems(me), ...savedViewItems(views.items), ...screenItems(me)],
    [recent.items, views.items, me],
  );

  const groups = useMemo(() => {
    const typed = text.trim();
    if (!typed) return rankItems(staticItems.filter((item) => item.group === 'recent' || item.group === 'actions' || item.group === 'views'), '');
    const extra = [];
    if (serial) extra.push({ id: `open:${serial}`, group: 'open', always: true, label: `פתיחת קריאה ${serial}`, bookingKey: serial });
    // the server's matches only count while they answer what is typed now
    if (query === typed && search.data?.data) extra.push(...requestItems(search.data.data).filter((item) => String(item.row.serial_number) !== serial));
    return rankItems([...extra, ...staticItems], typed);
  }, [text, query, serial, search.data, staticItems]);

  const items = flatten(groups);
  const [active, setActive] = useState(0);
  const [seenText, setSeenText] = useState(text);
  if (seenText !== text) {
    setSeenText(text);
    setActive(0);
  }
  const current = Math.min(active, Math.max(0, items.length - 1));
  const activeItem = items[current];

  useEffect(() => {
    if (!activeItem) return;
    listRef.current?.querySelector(`[data-id="${CSS.escape(activeItem.id)}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [activeItem]);

  const run = (item) => {
    if (!item) return;
    onClose();
    if (item.bookingKey) drawer.open(item.bookingKey);
    else if (item.href) router.push(item.href);
  };

  const onKeyDown = (event) => {
    if (!items.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current + step + items.length) % items.length);
    } else if (event.key === 'Home' && event.ctrlKey) {
      event.preventDefault();
      setActive(0);
    } else if (event.key === 'End' && event.ctrlKey) {
      event.preventDefault();
      setActive(items.length - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      run(activeItem);
    }
  };

  const searching = Boolean(text.trim()) && !me.is_handler_only && (query !== text.trim() || search.isFetching) && query.length >= 2;
  const optionId = (item) => `${listId}-${item.id}`;

  return (
    <Modal title="חיפוש מהיר" onClose={onClose} instant className="palette">
      <SearchField
        className="palette-input"
        value={text}
        onChange={setText}
        placeholder={me.is_handler_only ? 'מסך, פעולה או מספר קריאה' : 'קריאה, מסך או פעולה'}
        aria-label="חיפוש קריאה, מסך או פעולה"
        autoComplete="off"
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-activedescendant={activeItem ? optionId(activeItem) : undefined}
        onKeyDown={onKeyDown}
      />
      <div ref={listRef} id={listId} role="listbox" aria-label="תוצאות" className="palette-list">
        {groups.map((group) => (
          <div key={group.id} role="group" aria-labelledby={`${listId}-g-${group.id}`} className="palette-group">
            <div id={`${listId}-g-${group.id}`} className="palette-head">
              {group.label}
            </div>
            {group.items.map((item) => {
              const selected = item === activeItem;
              return (
                <div
                  key={item.id}
                  id={optionId(item)}
                  data-id={item.id}
                  role="option"
                  aria-selected={selected}
                  className="palette-item"
                  onMouseMove={() => (selected ? null : setActive(items.indexOf(item)))}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => run(item)}
                >
                  {item.typeId ? <DomainBadge bookingTypeId={item.typeId} size="sm" /> : <span className="palette-ico"><Icon name={GROUP_ICON[item.group] ?? 'right'} /></span>}
                  <span className="palette-text">
                    <b>{item.label}</b>
                    {item.hint ? <span className="small muted">{item.hint}</span> : null}
                  </span>
                  {item.row ? <StatusChip statusId={item.row.status_id} label={item.row.status_label} bookingTypeId={item.row.booking_type_id} /> : null}
                  {item.group === 'recent' && item.at ? <span className="small muted">{fmtAgo(item.at)}</span> : null}
                </div>
              );
            })}
          </div>
        ))}
        {!items.length ? <div className="empty small">{searching ? 'מחפש…' : text.trim() ? 'לא נמצאו תוצאות' : 'אפשר להקליד מספר קריאה, שם או מסך'}</div> : null}
        {items.length && searching ? <div className="empty small" role="status">מחפש קריאות…</div> : null}
      </div>
      <div className="palette-foot small muted" aria-hidden="true">
        <span><kbd>↑</kbd><kbd>↓</kbd> מעבר</span>
        <span><kbd>Enter</kbd> פתיחה</span>
        <span><kbd>Esc</kbd> סגירה</span>
      </div>
    </Modal>
  );
}

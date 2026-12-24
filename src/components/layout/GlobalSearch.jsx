'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useOutsideClose } from '@/components/ui/useOutsideClose';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { Icon } from '@/components/ui/Icon';
import { StatusChip } from '@/components/ui/Chips';
import { openPalette, PALETTE_SHORTCUT } from '@/features/palette/openPalette';
import { useBookingSearch } from '@/features/bookings/useBookingSearch';
import { useUnitSelection } from '@/lib/useUnitSelection';
import { useBookingDrawer } from '@/features/bookings/useBookingDrawer';
import { ownerLabel } from '@/lib/booking-owner';

const FOLDED_WIDTH = 48; // px: narrower than this it is only the icon (layout.css)

export function GlobalSearch() {
  const router = useRouter();
  const drawer = useBookingDrawer();
  const [value, setValue] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const input = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(value.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [value]);

  const results = useBookingSearch(query);
  const { selected } = useUnitSelection();

  const clear = () => {
    setValue('');
    setQuery('');
  };
  // the box and the results close as one. Folded to its icon it cannot show left text, so it lets go of it
  const close = () => {
    setOpen(false);
    input.current?.blur();
    if (wrap.current?.offsetWidth < FOLDED_WIDTH) clear();
  };

  useOutsideClose(open, (event) => {
    const focused = document.activeElement;
    // Escape on a result steps back to the field; there it closes
    if (event.type === 'keydown' && focused !== input.current && wrap.current?.contains(focused)) input.current?.focus();
    else close();
  }, [wrap]);

  const showAll = (q) => {
    close();
    router.push(`/requests?view=all&q=${encodeURIComponent(q)}`);
  };

  const pick = (key) => {
    close();
    clear();
    drawer.open(key);
  };

  const rows = results.data?.data ?? [];
  const total = results.data?.meta.total ?? 0;

  return (
    <div
      className="search"
      ref={wrap}
      role="search"
      data-open={open || value ? 'true' : undefined}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <Icon name="search" />
      <input
        ref={input}
        id="global-search"
        value={value}
        placeholder="חיפוש קריאה"
        aria-label="חיפוש קריאה לפי מספר קריאה, מספר אישי או שם"
        autoComplete="off"
        onChange={(event) => {
          setValue(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && value.trim()) showAll(value.trim());
        }}
      />
      <button type="button" className="search-kbd" tabIndex={-1} aria-label={'חיפוש מהיר: ' + PALETTE_SHORTCUT} data-tip="חיפוש מהיר בכל המערכת" onClick={() => openPalette()}>
        <kbd>{PALETTE_SHORTCUT}</kbd>
      </button>
      {open && query.length >= 2 ? (
        <div className="search-results">
          {results.isPending ? (
            <div className="empty small">מחפש…</div>
          ) : rows.length === 0 ? (
            <div className="empty small">{selected ? 'לא נמצאו קריאות ביחידות שנבחרו' : 'לא נמצאו קריאות'}</div>
          ) : (
            <>
              {rows.map((row) => (
                <button key={row.serial_number} type="button" onClick={() => pick(row.uuid ?? row.serial_number)}>
                  <DomainBadge bookingTypeId={row.booking_type_id} size="sm" />
                  <span style={{ flex: 1 }}>
                    <b>{ownerLabel(row)}</b>
                    <br />
                    <span className="small muted">
                      {row.booking_type_label} · <span className="serial">{row.serial_number}</span>
                    </span>
                  </span>
                  <StatusChip statusId={row.status_id} label={row.status_label} bookingTypeId={row.booking_type_id} />
                </button>
              ))}
              {total > rows.length ? (
                <button type="button" onClick={() => showAll(query)}>
                  <span className="small" style={{ color: 'var(--accent)' }}>
                    כל {total} התוצאות
                  </span>
                </button>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

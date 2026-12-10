'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { ExpandRow } from '@/components/ui/ExpandRow';
import { EmptyState, ErrorNotice, Loading } from '@/components/ui/Feedback';
import { PageHead } from '@/components/ui/PageHead';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import { fmtDateTime } from '@/lib/format';
import { sourceTag } from '@/lib/labels';
import { useFitToWindow } from '@/lib/useFitToWindow';
import { useSession } from '@/providers/SessionProvider';
import { ACTION_GROUPS, actionLabel, changedFields, fieldLabel, listChange, mergeOneSave, RESULT } from './labels';
import { VerifyButton } from './VerifyButton';
import { AuditTarget } from './AuditTarget';
import { useRowPreview } from '@/components/booking/useRowPreview';
import { ClearFilters } from '@/components/ui/ClearFilters';
import { usePublishDrawerList } from '@/features/bookings/drawerList';
import { useBookingDrawer } from '@/features/bookings/useBookingDrawer';
import { useShowValue, useAuditPages } from './useAuditData';
import { AuditPeople } from './AuditPeople';
import { useInfiniteScroll } from '@/lib/useInfiniteScroll';
import { ListEnd } from '@/components/ui/ListEnd';

const MIN_TABLE_HEIGHT = 320;

const EMPTY = { q: '', action: '', type: '', result: '', from: '', to: '' };

export function AuditScreen() {
  const { catalog } = useSession();
  const show = useShowValue();
  const [filters, setFilters] = useState(EMPTY);
  const [searchText, setSearchText] = useState('');
  const [open, setOpen] = useState(null);
  const update = (patch) => setFilters((current) => ({ ...current, ...patch }));

  useEffect(() => {
    const timer = window.setTimeout(() => update({ q: searchText.replace(/\D/g, '') }), 350);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const { q, ...base } = filters;
  const bySerial = useAuditPages(q ? { ...base, serial: q } : base, true);
  const byActor = useAuditPages({ ...base, actor: q }, Boolean(q));
  const lists = q ? [bySerial, byActor] : [bySerial];
  const query = {
    isPending: lists.some((list) => list.isPending),
    isError: lists.every((list) => list.isError),
    error: bySerial.error ?? byActor.error,
    isSuccess: lists.some((list) => list.isSuccess),
    isPlaceholderData: lists.some((list) => list.isPlaceholderData),
    refetch: () => Promise.all(lists.map((list) => list.refetch())),
    hasNextPage: lists.some((list) => list.hasNextPage),
    isFetchingNextPage: lists.some((list) => list.isFetchingNextPage),
    fetchNextPage: () => Promise.all(lists.filter((list) => list.hasNextPage && !list.isFetchingNextPage).map((list) => list.fetchNextPage())),
  };
  const seen = new Set();
  const rows = mergeOneSave(
    lists
      .flatMap((list) => list.data?.pages.flatMap((page) => page.data) ?? [])
      .filter((row) => (seen.has(row.id) ? false : seen.add(row.id)))
      .sort((a, b) => b.id - a.id),
  );
  const drawer = useBookingDrawer();
  const [peekId, setPeekId] = useState(null);
  const isOpenRow = (row) => drawer.matches({ uuid: row.booking_uuid, serial_number: row.booking_serial });
  const peekRowId = drawer.key
    ? (rows.find((row) => row.id === peekId && isOpenRow(row)) ?? rows.find(isOpenRow))?.id ?? null
    : null;
  const preview = useRowPreview(peekRowId);
  usePublishDrawerList([...new Set(rows.map((row) => row.booking_uuid ?? (row.booking_serial ? String(row.booking_serial) : null)).filter(Boolean))], { hasMore: query.hasNextPage, loadMore: query.fetchNextPage });
  const rowCells = (row) => {
    const result = RESULT[row.result] ?? { label: row.result, tone: '' };
    const source = sourceTag(row.source);
    return [
      fmtDateTime(row.occurred_at),
      row.actor_type === 'system' ? 'המערכת' : row.actor_name ?? '—',
      actionLabel(row.action),
      <AuditTarget key="target" row={row} onPeek={setPeekId} />,
      source ? <span className={`tag ${source.tone}`}>{source.label}</span> : '—',
      <span key="result" className={`chip ${result.tone}`}>{result.label}</span>,
    ];
  };
  const total = lists.reduce((sum, list) => sum + (list.data?.pages[0]?.meta.total ?? 0), 0);

  const card = useRef(null);
  const scroller = useRef(null);
  useFitToWindow(card, MIN_TABLE_HEIGHT);

  const sentinel = useRef(null);
  const { isFetchingNextPage } = query;
  useInfiniteScroll({ sentinel, scroller, query, ahead: 400, remountKey: rows.length });

  const filtered = Object.values(filters).some(Boolean);

  return (
    <div>
      <PageHead title="היסטוריית שינויים" hideTitle />
      <section ref={card} className="card fit-card">
        <div className="toolbar">
          <SearchField id="audit-search" width={220} value={searchText} placeholder="חיפוש" aria-label="חיפוש לפי מספר קריאה או מספר אישי" inputMode="numeric" onChange={setSearchText} />
          <Select autoWidth value={filters.action} aria-label="סוג פעולה" onChange={(event) => update({ action: event.target.value })} all="כל הפעולות" options={ACTION_GROUPS} />
          <Select autoWidth value={filters.type} aria-label="תחום" onChange={(event) => update({ type: event.target.value })} all="כל התחומים" options={catalog.booking_types} />
          <Select autoWidth value={filters.result} aria-label="תוצאה" onChange={(event) => update({ result: event.target.value })}>
            <option value="">כל התוצאות</option>
            {Object.entries(RESULT).map(([value, result]) => (
              <option key={value} value={value}>
                {result.label}
              </option>
            ))}
          </Select>
          <DateRangePicker value={{ from: filters.from, to: filters.to }} onChange={(range) => update(range)} />
          {filtered ? (
            <ClearFilters onClick={() => { setFilters(EMPTY); setSearchText(''); }} />
          ) : null}
          <span className="report-export">
            {query.isSuccess ? <span className="hint">{total} רשומות</span> : null}
            <VerifyButton />
          </span>
        </div>

        {query.isPending ? (
          <div className="card-body"><Loading rows={8} /></div>
        ) : query.isError && rows.length === 0 ? (
          <div className="card-body"><ErrorNotice animate error={query.error} onRetry={() => void query.refetch()} /></div>
        ) : rows.length === 0 ? (
          <div className="card-body"><EmptyState animate title={filtered ? 'אין רשומות שמתאימות לסינון.' : 'עדיין אין רשומות בהיסטוריה.'} /></div>
        ) : (
          <div className={`fit-fill${query.isPlaceholderData ? ' is-stale' : ''}`}>
          {preview.node}
          <div ref={scroller} className="queue-scroll audit-scroll">
            <table className="t">
              <thead>
                <tr>
                  <th>מתי</th>
                  <th>מי</th>
                  <th>פעולה</th>
                  <th>על מה</th>
                  <th>מקור</th>
                  <th>תוצאה</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const isOpen = open === row.id;
                  const changes = changedFields(row.before, row.after);
                  return (
                    <Fragment key={row.id}>
                      <tr {...preview.rowAttrs(row.id)} className={`clk${isOpen ? ' audit-open' : ''}${preview.rowClass(row.id)}`} aria-expanded={isOpen} tabIndex={0} onClick={() => setOpen(isOpen ? null : row.id)} onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), setOpen(isOpen ? null : row.id))}>
                        {rowCells(row).map((cell, index) => <td key={index} style={index === 0 ? { whiteSpace: 'nowrap' } : undefined}>{cell}</td>)}
                      </tr>
                      <ExpandRow open={isOpen} colSpan={6}>
                        <div className="audit-detail-body">
                            <AuditPeople row={row} />
                            {row.reason ? <p><b>{row.result === 'success' ? 'הערה' : 'סיבה'}:</b> {row.reason}</p> : null}
                            {changes.length ? (
                              <table className="t audit-diff">
                                <thead>
                                  <tr><th>שדה</th><th>לפני</th><th>אחרי</th></tr>
                                </thead>
                                <tbody>
                                  {changes.map((change) => {
                                    const lists = listChange(change);
                                    return lists ? (
                                      <tr key={change.key}>
                                        <td>{fieldLabel(change.key)}</td>
                                        <td>
                                          <span className="audit-items">
                                            {lists.removed.length
                                              ? lists.removed.map((item) => <span key={item} className="chip bad">− {show(change.key, [item])}</span>)
                                              : <span className="hint">—</span>}
                                          </span>
                                        </td>
                                        <td>
                                          <span className="audit-items">
                                            {lists.added.length
                                              ? lists.added.map((item) => <span key={item} className="chip ok">+ {show(change.key, [item])}</span>)
                                              : <span className="hint">—</span>}
                                          </span>
                                        </td>
                                      </tr>
                                    ) : (
                                      <tr key={change.key}>
                                        <td>{fieldLabel(change.key)}</td>
                                        <td>{show(change.key, change.before)}</td>
                                        <td><b>{show(change.key, change.after)}</b></td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            ) : !row.reason ? <p className="hint">אין פרטים נוספים לפעולה זו.</p> : null}
                        </div>
                      </ExpandRow>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            <ListEnd sentinel={sentinel} loadingMore={isFetchingNextPage} hasMore={query.hasNextPage} />
          </div>
          </div>
        )}
      </section>
    </div>
  );
}

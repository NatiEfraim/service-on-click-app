'use client';

import { useEffect, useRef, useState } from 'react';
import { DataTable } from '@/components/ui/DataTable';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { ExpandRow } from '@/components/ui/ExpandRow';
import { EmptyState, ErrorNotice, Loading } from '@/components/ui/Feedback';
import { UnfilteredNote } from '@/components/layout/UnitScopeNote';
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
    isError: lists.some((list) => list.isError),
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
  const columns = [
    { id: 'when', header: 'מתי', cellStyle: { whiteSpace: 'nowrap' }, cell: (row) => fmtDateTime(row.occurred_at) },
    { id: 'who', header: 'מי', cell: (row) => (row.actor_type === 'system' ? 'המערכת' : row.actor_name ?? '—') },
    { id: 'action', header: 'פעולה', cell: (row) => actionLabel(row.action) },
    { id: 'target', header: 'על מה', cell: (row) => <AuditTarget row={row} onPeek={setPeekId} /> },
    {
      id: 'source',
      header: 'מקור',
      cell: (row) => {
        const source = sourceTag(row.source);
        return source ? <span className={`tag ${source.tone}`}>{source.label}</span> : '—';
      },
    },
    {
      id: 'result',
      header: 'תוצאה',
      cell: (row) => {
        const result = RESULT[row.result] ?? { label: row.result, tone: '' };
        return <span className={`chip ${result.tone}`}>{result.label}</span>;
      },
    },
  ];
  const listCell = (change, items, tone, sign) => (
    <span className="audit-items">
      {items.length ? items.map((item) => <span key={item} className={`chip ${tone}`}>{sign} {show(change.key, [item])}</span>) : <span className="hint">—</span>}
    </span>
  );
  const diffColumns = [
    { id: 'field', header: 'שדה', cell: (change) => fieldLabel(change.key) },
    {
      id: 'before',
      header: 'לפני',
      cell: (change) => {
        const lists = listChange(change);
        return lists ? listCell(change, lists.removed, 'bad', '−') : show(change.key, change.before);
      },
    },
    {
      id: 'after',
      header: 'אחרי',
      cell: (change) => {
        const lists = listChange(change);
        return lists ? listCell(change, lists.added, 'ok', '+') : <b>{show(change.key, change.after)}</b>;
      },
    },
  ];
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
      {query.isError && rows.length > 0 ? <ErrorNotice error={query.error} onRetry={() => void query.refetch()} /> : null}
      <section ref={card} className="card fit-card">
        <UnfilteredNote style={{ margin: '12px 14px 0' }} />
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
          <DataTable
            scroll
            scrollRef={scroller}
            className="audit-scroll"
            rows={rows}
            rowKey={(row) => row.id}
            rowProps={(row) => {
              const isOpen = open === row.id;
              const toggle = () => setOpen(isOpen ? null : row.id);
              return { ...preview.rowAttrs(row.id), className: `clk${isOpen ? ' audit-open' : ''}${preview.rowClass(row.id)}`, 'aria-expanded': isOpen, tabIndex: 0, onClick: toggle, onKeyDown: (event) => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), toggle()) };
            }}
            after={(row) => {
              const changes = changedFields(row.before, row.after);
              return (
                <ExpandRow open={open === row.id} colSpan={6}>
                  <div className="audit-detail-body">
                    <AuditPeople row={row} />
                    {row.reason ? <p><b>{row.result === 'success' ? 'הערה' : 'סיבה'}:</b> {row.reason}</p> : null}
                    {changes.length ? (
                      <DataTable wrap={false} tableClassName="audit-diff" rows={changes} rowKey={(change) => change.key} columns={diffColumns} />
                    ) : !row.reason ? <p className="hint">אין פרטים נוספים לפעולה זו.</p> : null}
                  </div>
                </ExpandRow>
              );
            }}
            columns={columns}
            footer={<ListEnd sentinel={sentinel} loadingMore={isFetchingNextPage} hasMore={query.hasNextPage} />}
          />
          </div>
        )}
      </section>
    </div>
  );
}

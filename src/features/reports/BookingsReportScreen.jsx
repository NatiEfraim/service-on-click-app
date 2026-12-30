'use client';

import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DataTable } from '@/components/ui/DataTable';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { EmptyState, ErrorNotice, Loading, Notice } from '@/components/ui/Feedback';
import { PageHead } from '@/components/ui/PageHead';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import { useBookingDrawer } from '@/features/bookings/useBookingDrawer';
import { useRowPreview } from '@/components/booking/useRowPreview';
import { ClearFilters } from '@/components/ui/ClearFilters';
import { ApiError } from '@/lib/api/client';
import { bookingsReportApi } from '@/lib/api/endpoints';
import { fmtDateTime } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';
import { useFitToWindow } from '@/lib/useFitToWindow';
import { useSession } from '@/providers/SessionProvider';
import { useInfiniteScroll } from '@/lib/useInfiniteScroll';
import { downloadBlob } from '@/lib/export/download';
import { bookingKey } from '@/features/bookings/useBookingDrawer';
import { ListEnd } from '@/components/ui/ListEnd';
import { useBookingPages } from '@/features/bookings/useBookingPages';
import { BookingReportDialog } from './BookingReportDialog';
import { exportMessage } from './export-message';
import { reportChoices } from './report-choices';

const PER_PAGE = 25;
const MIN_TABLE_HEIGHT = 320;
const COLUMN_WIDTHS = ['9%', '12%', '12%', '14%', '9%', '10%', '13%', '13%', '8%'];
const EMPTY = { booking_type_id: '', status_id: '', from_created_at: '', to_created_at: '' };
const CENTER = { textAlign: 'center' };
const orDash = (value) => value ?? '—';
const REPORT_COLUMNS = [
  { id: 'serial', header: 'מספר קריאה', cell: (row) => <b>{row.serial_number}</b> },
  { id: 'type', header: 'תחום', cell: (row) => row.booking_type_label },
  { id: 'status', header: 'סטטוס', cell: (row) => row.status_label },
  { id: 'owner', header: 'שם המבקש', cell: (row) => orDash(row.owner_name) },
  { id: 'personal', header: 'מספר אישי', style: CENTER, cell: (row) => <span className="ltr">{orDash(row.owner_personal_number)}</span> },
  { id: 'unit', header: 'יחידה', cell: (row) => orDash(row.unit_name) },
  { id: 'created', header: 'נוצרה', cell: (row) => (row.created_at ? fmtDateTime(row.created_at) : '—') },
  { id: 'changed', header: 'סטטוס עודכן', cell: (row) => (row.status_changed_at ? fmtDateTime(row.status_changed_at) : '—') },
];

export function BookingsReportScreen() {
  const { me, catalog } = useSession();
  const drawer = useBookingDrawer();
  const preview = useRowPreview(drawer.key);
  const [filters, setFilters] = useState(EMPTY);
  const [search, setSearch] = useState('');
  const [reportKey, setReportKey] = useState(null);
  const settledSearch = useDebounced(search.trim());
  const q = search.trim() && settledSearch;
  const update = (patch) => setFilters((current) => ({ ...current, ...patch }));
  const { types, statuses } = reportChoices(me, catalog, filters.booking_type_id);
  const pickType = (id) => {
    const reachable = reportChoices(me, catalog, id).statuses.map((status) => String(status.id));
    update({ booking_type_id: id, status_id: reachable.includes(filters.status_id) ? filters.status_id : '' });
  };

  const sent = Object.fromEntries(Object.entries({ q, ...filters }).filter(([, value]) => value !== ''));
  const { query, rows, meta } = useBookingPages(['reports', 'bookings', sent], (page, signal) => bookingsReportApi.list({ ...sent, page, per_page: PER_PAGE }, signal));

  const card = useRef(null);
  const scroller = useRef(null);
  const sentinel = useRef(null);
  useFitToWindow(card, MIN_TABLE_HEIGHT, true, { fill: true });
  const { isFetchingNextPage } = query;
  useInfiniteScroll({ sentinel, scroller, query, ahead: 400, remountKey: rows.length });

  const exporting = useMutation({
    mutationFn: (withDetails) => bookingsReportApi.exportExcel(sent, { withDetails }),
    onSuccess: ({ blob, fileName }) => downloadBlob(blob, fileName),
  });

  const filtered = Object.keys(sent).length > 0;
  const invalid = query.error instanceof ApiError && query.error.invalid;
  const exportButton = (withDetails, label, tip) => {
    const running = exporting.isPending && exporting.variables === withDetails;
    return (
      <Button size="sm" variant={withDetails ? 'default' : 'primary'} icon="download" loading={running} data-tip={tip} disabled={exporting.isPending || q !== search.trim() || query.isPlaceholderData || query.isError || !meta || meta.total === 0} onClick={() => exporting.mutate(withDetails)}>
        {running ? 'מכין את הקובץ...' : label}
      </Button>
    );
  };

  const columns = [
    ...REPORT_COLUMNS,
    {
      id: 'report',
      header: <span className="sr">דו&quot;ח של הקריאה</span>,
      cell: (row) => (
        <Button
          size="sm"
          aria-label={`דו"ח של קריאה ${row.serial_number}`}
          onKeyDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            setReportKey(bookingKey(row));
          }}
        >
          דו&quot;ח
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHead title={'דו"ח קריאות'} hideTitle />
      {exporting.isError ? (
        <Notice tone="bad" style={{ marginBottom: 14 }}>
          {exportMessage(exporting.error)}
        </Notice>
      ) : null}

      {query.isError && query.data ? <ErrorNotice error={query.error} onRetry={() => void query.refetch()} /> : null}
      <section ref={card} className="card fit-card">
        <div className="toolbar">
          <SearchField id="report-q" width={240} maxLength={100} value={search} placeholder="מספר קריאה, מספר אישי או שם" aria-label="חיפוש לפי מספר קריאה, מספר אישי או שם" autoComplete="off" onChange={setSearch} />
          <Select autoWidth value={filters.booking_type_id} aria-label="תחום" onChange={(event) => pickType(event.target.value)} all="כל התחומים" options={types} />
          <Select autoWidth value={filters.status_id} aria-label="סטטוס" onChange={(event) => update({ status_id: event.target.value })} all="כל הסטטוסים" options={statuses} />
          <DateRangePicker
            label="נוצרה"
            value={{ from: filters.from_created_at, to: filters.to_created_at }}
            onChange={(range) => update({ from_created_at: range.from, to_created_at: range.to })}
          />
          {filtered ? (
            <ClearFilters onClick={() => { setFilters(EMPTY); setSearch(''); }} />
          ) : null}
          <span className="report-export">
            <span className="hint report-count">{meta ? `${meta.total} קריאות` : ''}</span>
            {exportButton(false, 'ייצוא לאקסל', 'רשימת הקריאות, כמו בטבלה')}
            {exportButton(true, 'ייצוא עם פרטי הקריאה', 'כל קריאה עם פרטי המבקש ועם כל התשובות שמולאו בטופס')}
          </span>
        </div>

        {query.isPending ? (
          <div className="card-body"><Loading rows={8} /></div>
        ) : query.isError && !query.data ? (
          <div className="card-body">
            {invalid ? <Notice tone="bad">{query.error.message}</Notice> : <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />}
          </div>
        ) : rows.length === 0 ? (
          <div className="card-body"><EmptyState title={filtered ? 'אין קריאות שמתאימות לסינון.' : 'אין קריאות להצגה.'} /></div>
        ) : (
          <div className={`fit-fill${query.isPlaceholderData ? ' is-stale' : ''}`}>
            {preview.node}
            <DataTable
              scroll
              scrollRef={scroller}
              className="audit-scroll"
              tableClassName="report-table"
              colWidths={COLUMN_WIDTHS}
              rows={rows}
              rowKey={(row) => row.uuid ?? row.serial_number}
              rowProps={(row) => ({ ...preview.rowAttrs(bookingKey(row)), className: `clk${preview.rowClass(bookingKey(row))}`, tabIndex: 0, onClick: () => drawer.open(bookingKey(row)), onKeyDown: (event) => event.key === 'Enter' && drawer.open(bookingKey(row)) })}
              columns={columns}
              footer={<ListEnd sentinel={sentinel} loadingMore={isFetchingNextPage} hasMore={query.hasNextPage} />}
            />
          </div>
        )}
      </section>
      {reportKey ? <BookingReportDialog bookingKey={reportKey} onClose={() => setReportKey(null)} /> : null}
    </div>
  );
}

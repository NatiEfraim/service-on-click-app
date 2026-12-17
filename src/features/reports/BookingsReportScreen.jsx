'use client';

import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DataTable } from '@/components/ui/DataTable';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { EmptyState, ErrorNotice, Loading, Notice } from '@/components/ui/Feedback';
import { PageHead } from '@/components/ui/PageHead';
import { Select } from '@/components/ui/Select';
import { useBookingDrawer } from '@/features/bookings/useBookingDrawer';
import { useRowPreview } from '@/components/booking/useRowPreview';
import { ClearFilters } from '@/components/ui/ClearFilters';
import { ApiError } from '@/lib/api/client';
import { bookingsReportApi } from '@/lib/api/endpoints';
import { fmtDateTime } from '@/lib/format';
import { useFitToWindow } from '@/lib/useFitToWindow';
import { useSession } from '@/providers/SessionProvider';
import { useToast } from '@/providers/UiProvider';
import { useInfiniteScroll } from '@/lib/useInfiniteScroll';
import { downloadBlob } from '@/lib/export/download';
import { bookingKey } from '@/features/bookings/useBookingDrawer';
import { ListEnd } from '@/components/ui/ListEnd';
import { useBookingPages } from '@/features/bookings/useBookingPages';

const PER_PAGE = 25;
const MIN_TABLE_HEIGHT = 320;
// serial, domain, status, requester, personal number, unit, created, status changed (fixed, so later pages cannot re-size them)
const COLUMN_WIDTHS = ['10%', '11%', '11%', '15%', '10%', '13%', '15%', '15%'];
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

function exportMessage(error) {
  if (!(error instanceof ApiError)) return 'ההורדה נכשלה. נסו שוב.';
  if (error.status === 503) return 'שמירת הדוח בגיבוי באחסון הקבצים נכשלה, ולכן הקובץ לא נשלח. נסו שוב בעוד כמה דקות.';
  if (error.status === 403) return 'אין לך הרשאה לייצא את הדוח.';
  if (error.status === 422) return 'אחד הסינונים אינו תקין. בדקו את התאריכים ונסו שוב.';
  return error.message || 'ההורדה נכשלה. נסו שוב.';
}

export function BookingsReportScreen() {
  const { catalog } = useSession();
  const toast = useToast();
  const drawer = useBookingDrawer();
  const preview = useRowPreview(drawer.key);
  const [filters, setFilters] = useState(EMPTY);
  const update = (patch) => setFilters((current) => ({ ...current, ...patch }));

  const sent = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== ''));
  const { query, rows, meta } = useBookingPages(['reports', 'bookings', sent], (page, signal) => bookingsReportApi.list({ ...sent, page, per_page: PER_PAGE }, signal));

  const card = useRef(null);
  const scroller = useRef(null);
  const sentinel = useRef(null);
  useFitToWindow(card, MIN_TABLE_HEIGHT, true, { fill: true });
  const { isFetchingNextPage } = query;
  useInfiniteScroll({ sentinel, scroller, query, ahead: 400, remountKey: rows.length });

  const exporting = useMutation({
    mutationFn: () => bookingsReportApi.exportExcel(sent),
    // in a tutorial nothing is built or downloaded (lib/api/endpoints.js)
    onSuccess: ({ blob, fileName, tutorial }) => (tutorial ? toast('בהדרכה לא מורידים קובץ. כאן הדו"ח היה יורד כקובץ אקסל.', 'ok') : downloadBlob(blob, fileName)),
  });

  const filtered = Object.keys(sent).length > 0;
  const invalid = query.error instanceof ApiError && query.error.invalid;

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
          <Select autoWidth value={filters.booking_type_id} aria-label="תחום" onChange={(event) => update({ booking_type_id: event.target.value })} all="כל התחומים" options={catalog.booking_types} />
          <Select autoWidth value={filters.status_id} aria-label="סטטוס" onChange={(event) => update({ status_id: event.target.value })} all="כל הסטטוסים" options={catalog.statuses} />
          <DateRangePicker
            label="נוצרה"
            value={{ from: filters.from_created_at, to: filters.to_created_at }}
            onChange={(range) => update({ from_created_at: range.from, to_created_at: range.to })}
          />
          {filtered ? (
            <ClearFilters onClick={() => update(EMPTY)} />
          ) : null}
          <span className="report-export">
            <span className="hint report-count">{meta ? `${meta.total} קריאות` : ''}</span>
            <Button size="sm" variant="primary" icon="download" data-tour="report-export" loading={exporting.isPending} disabled={query.isPlaceholderData || query.isError || !meta || meta.total === 0} onClick={() => exporting.mutate()}>
              {exporting.isPending ? 'מכין את הקובץ...' : 'ייצוא לאקסל'}
            </Button>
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
              columns={REPORT_COLUMNS}
              footer={<ListEnd sentinel={sentinel} loadingMore={isFetchingNextPage} hasMore={query.hasNextPage} />}
            />
          </div>
        )}
      </section>
    </div>
  );
}

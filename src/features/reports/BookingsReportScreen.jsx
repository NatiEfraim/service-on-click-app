'use client';

import { useMutation } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DataTable } from '@/components/ui/DataTable';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { EmptyState, ErrorNotice, Loading, Notice } from '@/components/ui/Feedback';
import { UnitScopeNote } from '@/components/layout/UnitScopeNote';
import { PageHead } from '@/components/ui/PageHead';
import { useBookingDrawer } from '@/features/bookings/useBookingDrawer';
import { useRowPreview } from '@/components/booking/useRowPreview';
import { ClearFilters } from '@/components/ui/ClearFilters';
import { ApiError } from '@/lib/api/client';
import { bookingsReportApi } from '@/lib/api/endpoints';
import { WorkflowFilterFields } from '@/features/requests/WorkflowFilterFields';
import { normalizeWorkflowFilters, workflowFilterOptions } from '@/features/requests/workflow-filters';
import { reportTypeIds } from '@/lib/nav';
import { topicHandlerStages } from '@/lib/topicTypes';
import { fmtDateTime } from '@/lib/format';
import { useFitToWindow } from '@/lib/useFitToWindow';
import { useUnitSelection } from '@/lib/useUnitSelection';
import { useSession } from '@/providers/SessionProvider';
import { useToast } from '@/providers/UiProvider';
import { useInfiniteScroll } from '@/lib/useInfiniteScroll';
import { downloadBlob, reportFileName } from '@/lib/export/download';
import { printHtml, reportHtml } from '@/lib/export/printReport';
import { bookingKey } from '@/features/bookings/useBookingDrawer';
import { ListEnd } from '@/components/ui/ListEnd';
import { useBookingPages } from '@/features/bookings/useBookingPages';

const PER_PAGE = 25;
const MIN_TABLE_HEIGHT = 320;
const COLUMN_WIDTHS = ['9%', '11%', '11%', '13%', '13%', '9%', '10%', '12%', '12%'];
const EMPTY = { types: '', stage: '', statuses: '', from_created_at: '', to_created_at: '' };
const CENTER = { textAlign: 'center' };
const orDash = (value) => value ?? '—';
const REPORT_COLUMNS = [
  { id: 'serial', header: 'מספר קריאה', cell: (row) => <b>{row.serial_number}</b> },
  { id: 'type', header: 'תחום', cell: (row) => row.booking_type_label },
  { id: 'status', header: 'סטטוס', cell: (row) => row.status_label },
  { id: 'stage', header: 'תחנה', cell: (row) => orDash(row.stage_label) },
  { id: 'owner', header: 'שם המבקש', cell: (row) => orDash(row.owner_name) },
  { id: 'personal', header: 'מספר אישי', style: CENTER, cell: (row) => <span className="ltr">{orDash(row.owner_personal_number)}</span> },
  { id: 'unit', header: 'יחידה', cell: (row) => orDash(row.unit_name) },
  { id: 'created', header: 'נוצרה', cell: (row) => (row.created_at ? fmtDateTime(row.created_at) : '—') },
  { id: 'changed', header: 'סטטוס עודכן', cell: (row) => (row.status_changed_at ? fmtDateTime(row.status_changed_at) : '—') },
];

const day = (value) => (value ? fmtDateTime(value) : '');
const PRINT_COLUMNS = [
  { header: 'מספר קריאה', width: 7, value: (row) => row.serial_number },
  { header: 'תחום', width: 8, value: (row) => row.booking_type_label },
  { header: 'סטטוס', width: 9, value: (row) => row.status_label },
  { header: 'תחנה', width: 9, value: (row) => row.stage_label },
  { header: 'שם המבקש', width: 8, value: (row) => row.owner_name },
  { header: 'תעודת זהות', width: 7, value: (row) => row.owner_personal_id },
  { header: 'מספר אישי', width: 6, value: (row) => row.owner_personal_number },
  { header: 'יחידה', width: 6, value: (row) => row.unit_name },
  { header: 'נוצרה', width: 7, value: (row) => day(row.created_at) },
  { header: 'סטטוס עודכן', width: 7, value: (row) => day(row.status_changed_at) },
  { header: 'פרטי הבקשה', width: 26, value: (row) => row.details },
];

// backup: the Excel export is kept in the file storage first, and 503 says that failed; a PDF makes no backup
function exportMessage(error, { backup = false } = {}) {
  if (!(error instanceof ApiError)) return 'ההורדה נכשלה. נסו שוב.';
  if (backup && error.status === 503) return 'שמירת הדוח בגיבוי באחסון הקבצים נכשלה, ולכן הקובץ לא נשלח. נסו שוב בעוד כמה דקות.';
  if (error.status === 403) return 'אין לך הרשאה לייצא את הדוח.';
  return error.message || 'ההורדה נכשלה. נסו שוב.';
}

export function BookingsReportScreen() {
  const { me, catalog } = useSession();
  const toast = useToast();
  const drawer = useBookingDrawer();
  const preview = useRowPreview(drawer.key);
  const [filters, setFilters] = useState(EMPTY);
  // only the domains this person reports on, not all those they handle
  const reporter = useMemo(() => ({ ...me, managed_booking_types: reportTypeIds(me) }), [me]);
  const types = me.is_super_admin ? catalog.booking_types : catalog.booking_types.filter((type) => reporter.managed_booking_types.includes(Number(type.id)));
  const update = (patch) => setFilters((current) => normalizeWorkflowFilters({ ...current, ...patch }, reporter, catalog));

  const sent = Object.fromEntries(Object.entries({ ...filters, stage: topicHandlerStages(filters.stage) }).filter(([, value]) => value !== ''));
  const { selected, units, offered } = useUnitSelection();
  const { query, rows, meta } = useBookingPages(['reports', 'bookings', sent], (page, signal, chosen) => bookingsReportApi.list({ ...sent, units: chosen, page, per_page: PER_PAGE }, signal));
  const exported = selected ? { ...sent, units } : sent; // the file holds what the screen shows

  const card = useRef(null);
  const scroller = useRef(null);
  const sentinel = useRef(null);
  useFitToWindow(card, MIN_TABLE_HEIGHT, true, { fill: true });
  const { isFetchingNextPage } = query;
  useInfiniteScroll({ sentinel, scroller, query, ahead: 400, remountKey: rows.length });

  const exporting = useMutation({
    mutationFn: () => bookingsReportApi.exportExcel(exported),
    // in a tutorial nothing is built or downloaded (lib/api/endpoints.js)
    onSuccess: ({ blob, fileName, tutorial }) => (tutorial ? toast('בהדרכה לא מורידים קובץ. כאן הדו"ח היה יורד כקובץ אקסל.', 'ok') : downloadBlob(blob, fileName)),
  });

  const printing = useMutation({
    mutationFn: async () => {
      const { data, meta: printed, tutorial } = await bookingsReportApi.printable(exported);
      if (tutorial) return { tutorial };
      return { html: reportHtml({ title: 'דו"ח קריאות', summary: `${printed.total} קריאות${selected ? ` · ${offered.map((unit) => unit.name).join(', ')}` : ''} · הופק ${fmtDateTime(printed.generated_at)}`, columns: PRINT_COLUMNS, rows: data }) };
    },
  });
  const cancelPrint = useRef(null);
  useEffect(() => () => cancelPrint.current?.(), []);
  // given to mutate(), not to useMutation(): it does not run once the screen was left
  const openPrint = ({ html, tutorial }) => {
    if (tutorial) toast('בהדרכה לא נפתח חלון הדפסה. כאן הדו"ח היה נשמר כ-PDF.', 'ok');
    else cancelPrint.current = printHtml(html, reportFileName('pdf').replace(/\.pdf$/, ''));
  };
  const failed = exporting.error ?? printing.error;
  const blocked = query.isPlaceholderData || query.isError || !meta || meta.total === 0 || exporting.isPending || printing.isPending;

  const filtered = Object.keys(sent).length > 0;
  const invalid = query.error instanceof ApiError && query.error.invalid;

  return (
    <div>
      <PageHead title={'דו"ח קריאות'} hideTitle />
      {failed ? (
        <Notice tone="bad" style={{ marginBottom: 14 }}>
          {exportMessage(failed, { backup: failed === exporting.error })}
        </Notice>
      ) : null}

      {query.isError && query.data ? <ErrorNotice error={query.error} onRetry={() => void query.refetch()} /> : null}
      <section ref={card} className="card fit-card">
        <div className="toolbar">
          <WorkflowFilterFields labelled={false} filters={filters} types={types} options={workflowFilterOptions(reporter, catalog, filters.types)} onChange={update} />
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
            <Button size="sm" variant="primary" icon="download" data-tour="report-export" loading={exporting.isPending} disabled={blocked} onClick={() => { printing.reset(); exporting.mutate(); }}>
              {exporting.isPending ? 'מכין את הקובץ...' : 'ייצוא לאקסל'}
            </Button>
            <Button size="sm" icon="download" loading={printing.isPending} disabled={blocked} onClick={() => { exporting.reset(); printing.mutate(undefined, { onSuccess: openPrint }); }}>
              {printing.isPending ? 'מכין את הדו"ח...' : 'ייצוא ל-PDF'}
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
          <div className="card-body"><EmptyState title={filtered ? 'אין קריאות שמתאימות לסינון.' : 'אין קריאות להצגה.'}><UnitScopeNote /></EmptyState></div>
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

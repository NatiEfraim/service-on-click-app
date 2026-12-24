'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DataTable } from '@/components/ui/DataTable';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ExpandRow } from '@/components/ui/ExpandRow';
import { EmptyState, ErrorNotice, Loading, Notice } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { UnfilteredNote } from '@/components/layout/UnitScopeNote';
import { PageHead } from '@/components/ui/PageHead';
import { StatTile } from '@/components/ui/Stat';
import { usePresence } from '@/components/ui/usePresence';
import { ResolveConflictDialog } from '@/features/bookings/ResolveConflictDialog';
import { useBookingDrawer } from '@/features/bookings/useBookingDrawer';
import { toApiError } from '@/lib/api/client';
import { syncApi } from '@/lib/api/endpoints';
import { invalidateWork, keys } from '@/lib/api/keys';
import { fmtAgo, fmtDateTime } from '@/lib/format';
import { DRAWER_EXIT_MS } from '@/lib/motion';
import { useToast } from '@/providers/UiProvider';
import { BookingLink } from './BookingLink';
import { FileRecords } from './FileRecords';
import { conflictBooking, syncProblemCount } from './state';
import { useWindowMeasure } from '@/components/ui/useWindowMeasure';

const KIND_LABEL = { booking_status: 'סטטוסים של קריאות', booking_values: 'תיקוני ערכים', system_config: 'הגדרות מערכת' };
const STATE = {
  queued: { label: 'ממתין לשליחה', tone: 'warn' },
  sent: { label: 'נשלח', tone: 'ok' },
  failed: { label: 'נכשל', tone: 'bad' },
  blocked: { label: 'נחסם', tone: 'bad' },
  superseded: { label: 'הוחלף בשליחה חדשה', tone: '' },
  awaiting_external_support: { label: 'ממתין לתמיכה באפליקציה', tone: 'warn' },
};
const stateOf = (state) => STATE[state] ?? { label: state, tone: '' };

function PendingDecisionRow({ row, selected }) {
  const source = useRef(null);
  const [position, setPosition] = useState(null);
  const presence = usePresence(selected, DRAWER_EXIT_MS);

  useWindowMeasure(Boolean(selected), () => {
    const bounds = source.current.getBoundingClientRect();
    const scroller = source.current.closest('.sync-pending');
    const viewport = scroller.getBoundingClientRect();
    const headerBottom = scroller.querySelector('thead').getBoundingClientRect().bottom;
    if (bounds.top < headerBottom || bounds.bottom > viewport.bottom) {
      setPosition(null);
      return;
    }
    const columns = Array.from(source.current.cells, (cell) => `${cell.getBoundingClientRect().width}px`);
    setPosition({
      '--decision-columns': columns.join(' '),
      '--decision-top': `${bounds.top}px`,
      '--decision-left': `${bounds.left}px`,
      '--decision-right': `${window.innerWidth - bounds.right}px`,
      '--decision-height': `${bounds.height}px`,
    });
  }, [selected]);

  const showPreview = presence.mounted && position;
  const label = row.status_label ?? row.status_id;
  const time = fmtAgo(row.decided_at);
  return (
    <>
      <tr ref={source} data-preview={Boolean(showPreview) || undefined} data-closing={presence.closing || undefined}>
        <td><BookingLink serial={row.booking_serial} uuid={row.booking_uuid} /></td>
        <td><span>{label}</span></td>
        <td style={{ whiteSpace: 'nowrap' }}><span>{time}</span></td>
      </tr>
      {showPreview ? createPortal(
        <div className="sync-decision-preview" data-closing={presence.closing || undefined} style={position} dir="rtl" aria-hidden="true">
          <span><span className="linkbtn">{row.booking_serial}</span></span>
          <span>{label}</span>
          <span>{time}</span>
        </div>,
        document.body,
      ) : null}
    </>
  );
}

export function SyncScreen() {
  const client = useQueryClient();
  const toast = useToast();
  const drawer = useBookingDrawer();
  const query = useQuery({ queryKey: keys.sync, queryFn: ({ signal }) => syncApi.overview(signal), refetchInterval: 30_000 });
  const [openFile, setOpenFile] = useState(null);
  const [resolving, setResolving] = useState(null);

  const run = useMutation({
    mutationFn: () => syncApi.run(),
    onSuccess: async (result) => {
      const data = result?.data ?? result;
      toast(data?.busy ? 'שליחה כבר מתבצעת - נסו שוב עוד רגע.' : data?.enabled === false ? 'השליחה לאפליקציה כבויה בשרת.' : 'השליחה הופעלה.', data?.busy || data?.enabled === false ? 'bad' : 'ok');
      await invalidateWork(client);
    },
    onError: (e) => toast(toApiError(e, 'השליחה נכשלה.').message, 'bad'),
  });
  const retry = useMutation({
    mutationFn: (id) => syncApi.retry(id),
    onSuccess: async () => {
      toast('הקובץ נשלח שוב.', 'ok');
      await invalidateWork(client);
    },
    onError: async (e) => {
      toast(toApiError(e, 'השליחה החוזרת נכשלה.').message, 'bad');
      await invalidateWork(client);
    },
  });

  if (query.isPending) return <Loading rows={10} />;
  if (query.isError) return <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />;

  const { health, files, conflicts, pending_decisions: pending, can_operate: canOperate } = query.data;
  const stuckFiles = files.filter((file) => file.state === 'failed' || file.state === 'blocked');
  const openConflicts = conflicts.filter((conflict) => conflict.state === 'open');
  const problems = syncProblemCount(health);
  const overall = !health.export_enabled ? 'off' : problems ? 'bad' : health.pending_decisions > 0 ? 'warn' : 'ok';
  const OVERALL = {
    ok: 'הסנכרון תקין: כל ההחלטות נשלחו לאפליקציה.',
    warn: `יש ${health.pending_decisions} החלטות שממתינות לשליחה הבאה.`,
    bad: `יש ${problems} תקלות שדורשות טיפול.`,
    off: 'השליחה לאפליקציה כבויה בשרת.',
  };

  return (
    <div>
      <PageHead hideTitle title="סנכרון עם האפליקציה" />
      <UnfilteredNote style={{ marginBottom: 14 }} />

      <section className="card sync-strip">
        <div className={`sync-light ${overall}`}>
          <span className="sync-dot" aria-hidden="true" />
          <b>{OVERALL[overall]}</b>
          <span className="report-export">
            <Link className="btn sm ghost" href="/manage/hatch">צוהר דיגיטלי</Link>
            {canOperate ? (
              <Button size="sm" variant="primary" icon="sync" data-tour="sync-run" loading={run.isPending} onClick={() => run.mutate()}>
                סנכרון עכשיו
              </Button>
            ) : null}
          </span>
        </div>
        <div className="stat-tiles">
          <StatTile label="שליחה אחרונה" value={health.last_sent_at ? fmtAgo(health.last_sent_at) : 'עדיין לא'} sub={health.last_sent_at ? fmtDateTime(health.last_sent_at) : null} />
          <StatTile label="החלטות ממתינות" value={health.pending_decisions} tone={health.pending_decisions ? 'warn' : ''} />
          <StatTile label="קבצים שנכשלו" value={health.failed_files + health.blocked_files} tone={health.failed_files + health.blocked_files ? 'bad' : ''} />
          <StatTile label="התנגשויות פתוחות" value={health.open_conflicts} tone={health.open_conflicts ? 'bad' : ''} />
        </div>
      </section>

      <Card title="דורש טיפול" spaced>
        {problems === 0 ? (
          <div className="card-body sync-clear">
            <Icon name="check" /> אין תקלות פתוחות.
          </div>
        ) : (
          <div className="card-body sync-problems">
            {problems > stuckFiles.length + openConflicts.length ? <Notice tone="warn">יש תקלות נוספות שאינן נכללות ברשומות האחרונות שהשרת מחזיר.</Notice> : null}
            {openConflicts.map((conflict) => (
              <div key={`c${conflict.id}`} className="sync-problem">
                <span className="chip bad">התנגשות</span>
                <span>
                  קריאה <BookingLink serial={conflict.booking_serial} uuid={conflict.booking_uuid} />
                  {conflict.booking_type_label ? ` · ${conflict.booking_type_label}` : ''}: כאן <b>{conflict.internal_label ?? conflict.internal_status_id}</b>, באפליקציה <b>{conflict.external_label ?? conflict.external_status_id}</b>
                  <span className="hint"> · {fmtDateTime(conflict.detected_at)}</span>
                </span>
                {canOperate ? (
                  <span className="sync-actions">
                    <Button size="sm" variant="primary" onClick={() => setResolving({ conflict, resolution: 'keep_internal' })}>השארת ההחלטה מהמערכת</Button>
                    <Button size="sm" variant="ghost" onClick={() => setResolving({ conflict, resolution: 'accept_external' })}>עדכון לפי האפליקציה</Button>
                  </span>
                ) : null}
              </div>
            ))}
            {stuckFiles.map((file) => (
              <div key={`f${file.id}`} className="sync-problem">
                <span className={`chip ${stateOf(file.state).tone}`}>{stateOf(file.state).label}</span>
                <span>
                  {KIND_LABEL[file.kind] ?? file.kind} · <span className="ltr">{file.file_name}</span>
                  {file.last_error ? <span className="hint"> · {file.last_error}</span> : null}
                  <span className="hint"> · {file.attempts} ניסיונות</span>
                </span>
                {canOperate ? (
                  <span className="sync-actions">
                    <Button size="sm" icon="sync" loading={retry.isPending && retry.variables === file.id} onClick={() => retry.mutate(file.id)}>שליחה חוזרת</Button>
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="grid g-7-5 mt sync-grid">
        <Card title="קבצים אחרונים" hint="לחיצה על קובץ מציגה את הקריאות שבו">
          {files.length === 0 ? (
            <div className="card-body"><EmptyState title="עדיין לא נשלחו קבצים." /></div>
          ) : (
            <DataTable
              className="sync-files"
              rows={files}
              rowKey={(file) => file.id}
              rowProps={(file) => {
                const isOpen = openFile === file.id;
                return { className: `clk${isOpen ? ' audit-open' : ''}`, 'aria-expanded': isOpen, tabIndex: 0, onClick: () => setOpenFile(isOpen ? null : file.id), onKeyDown: (event) => event.key === 'Enter' && setOpenFile(isOpen ? null : file.id) };
              }}
              after={(file) => (
                <ExpandRow open={openFile === file.id} colSpan={4}>
                  <FileRecords file={file} />
                </ExpandRow>
              )}
              columns={[
                { id: 'when', header: 'מתי', cellStyle: { whiteSpace: 'nowrap' }, cell: (file) => fmtDateTime(file.completed_at ?? file.created_at) },
                { id: 'kind', header: 'סוג', cell: (file) => KIND_LABEL[file.kind] ?? file.kind },
                { id: 'count', header: 'רשומות', className: 'num', cell: (file) => file.record_count ?? '—' },
                { id: 'state', header: 'מצב', cell: (file) => <span className={`chip ${stateOf(file.state).tone}`}>{stateOf(file.state).label}</span> },
              ]}
            />
          )}
        </Card>

        <Card title="ממתינות לשליחה" hint="החלטות שהתקבלו כאן ועוד לא נשלחו לאפליקציה">
          {pending.length === 0 ? (
            <div className="card-body sync-clear"><Icon name="check" /> כל ההחלטות נשלחו.</div>
          ) : (
            <DataTable
              className="sync-files sync-pending"
              rows={pending}
              rowKey={(row) => row.booking_serial}
              renderRow={(row) => <PendingDecisionRow row={row} selected={drawer.matches({ uuid: row.booking_uuid, serial_number: row.booking_serial })} />}
              columns={[
                { id: 'serial', header: 'קריאה' },
                { id: 'decision', header: 'החלטה' },
                { id: 'when', header: 'מתי' },
              ]}
            />
          )}
        </Card>
      </div>

      {resolving ? (
        <ResolveConflictDialog
          booking={conflictBooking(resolving.conflict)}
          resolution={resolving.resolution}
          onClose={() => setResolving(null)}
        />
      ) : null}
    </div>
  );
}

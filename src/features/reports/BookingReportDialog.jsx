'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DataTable } from '@/components/ui/DataTable';
import { ErrorNotice, Loading, Notice } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { BookingAnswers, BookingComments, BookingRequester } from '@/features/bookings/BookingParts';
import { actorOf, hoursUntilNext } from '@/features/bookings/stageTimes';
import { bookingsApi, bookingsReportApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { attachmentsOf, describeValues } from '@/lib/booking-values';
import { downloadBlob } from '@/lib/export/download';
import { fmtDateTime, fmtHours } from '@/lib/format';
import { useSession } from '@/providers/SessionProvider';
import { exportMessage } from './export-message';

const HISTORY_COLUMNS = [
  { id: 'at', header: 'תאריך ושעה', cell: ({ entry }) => fmtDateTime(entry.occurred_at) },
  { id: 'status', header: 'סטטוס', cell: ({ entry }) => <b>{entry.status_label}</b> },
  { id: 'action', header: 'פעולה', cell: ({ entry }) => entry.action_label || '—' },
  { id: 'actor', header: 'בוצע על ידי', cell: ({ entry }) => actorOf(entry) || '—' },
  { id: 'hours', header: 'זמן בסטטוס', cell: ({ hours }) => fmtHours(hours) },
];

function Part({ title, details = true, children }) {
  return (
    <section className="panel">
      <header>
        <h2>{title}</h2>
      </header>
      {details ? (
        <div className="body">
          <dl className="kv">{children}</dl>
        </div>
      ) : (
        children
      )}
    </section>
  );
}

function Report({ booking }) {
  const { unitName } = useSession();
  const files = attachmentsOf(booking).length;

  return (
    <>
      <div className="cols2">
        <Part title="הקריאה">
          <dt>תחום</dt>
          <dd>{booking.booking_type_label}</dd>
          <dt>סטטוס</dt>
          <dd>{booking.status_label}</dd>
          <dt>יחידה</dt>
          <dd>{unitName(booking.unit_id)}</dd>
          {booking.department_label ? (
            <>
              <dt>מחלקה</dt>
              <dd>{booking.department_label}</dd>
            </>
          ) : null}
          <dt>נוצרה</dt>
          <dd>{fmtDateTime(booking.opened_at)}</dd>
          <dt>סטטוס עודכן</dt>
          <dd>{fmtDateTime(booking.status_changed_at)}</dd>
          {files ? (
            <>
              <dt>קבצים מצורפים</dt>
              <dd>{files}</dd>
            </>
          ) : null}
        </Part>
        <Part title="המבקש">
          <BookingRequester booking={booking} />
        </Part>
      </div>
      {describeValues(booking.booking_values).length ? (
        <Part title="התשובות בטופס">
          <BookingAnswers values={booking.booking_values} />
        </Part>
      ) : null}
      <Part title="היסטוריית סטטוסים" details={false}>
        <DataTable columns={HISTORY_COLUMNS} rows={booking.history.map((entry, index) => ({ entry, index, hours: hoursUntilNext(booking.history, index) }))} rowKey={(row) => row.index} emptyRow="אין רשומות" />
      </Part>
      {booking.comments.length ? <BookingComments booking={booking} /> : null}
    </>
  );
}

export function BookingReportDialog({ bookingKey, onClose }) {
  const query = useQuery({ queryKey: keys.bookingDetail(bookingKey), queryFn: ({ signal }) => bookingsApi.get(bookingKey, signal), staleTime: 5_000, retry: false });
  const exporting = useMutation({
    mutationFn: () => bookingsReportApi.exportBooking(bookingKey),
    onSuccess: ({ blob, fileName }) => downloadBlob(blob, fileName),
  });

  return (
    <Modal
      wide
      title={query.data ? `דו"ח קריאה ${query.data.serial_number}` : 'דו"ח קריאה'}
      onClose={onClose}
      footer={
        <>
          <Button variant="primary" icon="download" loading={exporting.isPending} disabled={!query.data} onClick={() => exporting.mutate()}>
            {exporting.isPending ? 'מכין את הקובץ...' : 'ייצוא לאקסל'}
          </Button>
          <Button onClick={onClose}>סגירה</Button>
        </>
      }
    >
      {exporting.isError ? <Notice tone="bad">{exportMessage(exporting.error)}</Notice> : null}
      {query.data ? <Report booking={query.data} /> : query.isError ? <ErrorNotice error={query.error} title={'לא ניתן להציג את הדו"ח.'} onRetry={() => void query.refetch()} /> : <Loading rows={10} />}
    </Modal>
  );
}

export function BookingReportButton({ bookingKey, bookingTypeId }) {
  const { can, me } = useSession();
  const [open, setOpen] = useState(false);
  if (!can('reports.view') || !(me.report_booking_types ?? []).includes(bookingTypeId)) return null;

  return (
    <>
      <Button size="sm" icon="file" data-tip="כל פרטי הקריאה במקום אחד, עם ייצוא לאקסל" onClick={() => setOpen(true)}>
        דו&quot;ח
      </Button>
      {open ? <BookingReportDialog bookingKey={bookingKey} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

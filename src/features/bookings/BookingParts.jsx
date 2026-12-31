import { Fragment } from 'react';
import { CommentsPanel } from '@/components/booking/CommentsPanel';
import { RequesterRows } from '@/components/booking/RequesterRows';
import { describeValues } from '@/lib/booking-values';

export function BookingRequester({ booking }) {
  return (
    <RequesterRows
      name={booking.owner_name || booking.booking_owner?.full_name || null}
      personalNumber={booking.owner_personal_number ?? booking.booking_owner?.personal_number}
      personalId={booking.owner_personal_id}
      phone={booking.booking_owner?.phone}
    />
  );
}

export function BookingAnswers({ values }) {
  return describeValues(values).map((line, index) => (
    <Fragment key={index}>
      <dt className={line.depth ? 'sub' : undefined}>{line.label}</dt>
      <dd className={line.depth ? 'sub' : undefined}>{line.text}</dd>
    </Fragment>
  ));
}

export function BookingComments({ booking }) {
  return (
    <CommentsPanel
      comments={booking.comments.map((comment) => ({
        id: comment.id,
        author: comment.user?.full_name || comment.user?.personal_id || 'מבקש',
        when: comment.created_at,
        text: comment.comment,
      }))}
    />
  );
}

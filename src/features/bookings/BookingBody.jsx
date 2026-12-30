'use client';

import { useState, useContext } from 'react';
import { DataTable } from '@/components/ui/DataTable';
import { DepartmentChip } from '@/components/booking/DepartmentChip';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { Rail, StageTimeline } from '@/components/booking/RouteViz';
import { actorOf, hoursUntilNext } from './stageTimes';
import { Button } from '@/components/ui/Button';
import { Chip, NeedsDecision, SourceTag, StatusChip } from '@/components/ui/Chips';
import { PendingExportTag } from '@/components/ui/PendingExportTag';
import { PhoneText } from '@/components/ui/Phone';
import { Notice } from '@/components/ui/Feedback';
import { auditSentence } from '@/lib/audit-sentence';
import { attachmentsOf } from '@/lib/booking-values';
import { fmtDateTime, fmtHours } from '@/lib/format';
import { isWholeWay, targetOf, targetText } from '@/lib/targets';
import { actionTone, actionVariant, ROLE_NAME, STAGE_SHORT } from '@/lib/labels';
import { useSession } from '@/providers/SessionProvider';
import { actionBlock, orderedActions } from '@/lib/booking-actions';
import { isCancellationRequest, isHoldStatus } from '@/lib/booking-workflow';
import { hasOwnRoute, sectionLabel } from '@/lib/routeTypes';
import { isTopicType, topicHandlerName } from '@/lib/topicTypes';
import { AttachmentsPanel } from './Attachments';
import { BookingAnswers, BookingComments, BookingRequester } from './BookingParts';
import { ConflictBanner } from './ConflictBanner';
import { HandlerBlock } from './HandlerBlock';
import { HandlerFieldsPanel } from './HandlerFieldsPanel';
import { ResolveConflictDialog } from './ResolveConflictDialog';
import { useStatusAction } from './useStatusAction';
import { DrawerDecisionContext } from './drawerList';

function FadingTag({ value, children }) {
  const [current, setCurrent] = useState({ value, children });
  const [previous, setPrevious] = useState(null);

  if (current.value !== value) {
    setPrevious(current.value == null ? null : current);
    setCurrent({ value, children });
  }

  if (value == null && !previous) return null;

  return (
    <span className="booking-tag" data-replacing={Boolean(previous && value != null) || undefined}>
      {previous && (
        <span key={`out-${previous.value}`} className="booking-tag-out" aria-hidden="true"
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setPrevious(null);
          }}>
          {previous.children}
        </span>
      )}
      {value != null && <span key={value} className="booking-tag-in">{children}</span>}
    </span>
  );
}

function openText(booking) {
  if (booking.stage === 'closed') return '';
  const target = isTopicType(booking.booking_type_id) ? null : targetOf(booking);
  if (target && isWholeWay(target)) return ` · פתוחה ${targetText(target)}`;
  return ` · פתוחה ${fmtHours(booking.total_age_hours)}${target ? ` · ${targetText(target)}` : ''}`;
}

export function Body({ booking }) {
  const session = useSession();
  const { catalog, can, canAct, unitName, typeName, departmentName, statusLabel } = session;
  const status = useStatusAction({ onDone: useContext(DrawerDecisionContext) ?? undefined });
  const [resolving, setResolving] = useState(null);

  const routeType = hasOwnRoute(booking.booking_type_id) || (Array.isArray(booking.progress) && booking.progress.length > 0);
  const handlerFields = Array.isArray(booking.handler_fields) ? booking.handler_fields : [];
  const requesterValues = handlerFields.length ? (booking.booking_values ?? []).filter((node) => node.section !== 'handler') : booking.booking_values;
  const attachments = attachmentsOf(booking);
  const conflict = booking.sync.open_conflict;
  const history = booking.history;
  const webOnly = isTopicType(booking.booking_type_id);
  const actions = orderedActions(booking).toSorted((a, b) => {
    if (routeType) return 0;
    const rank = (item) => (actionTone(item) === 'danger' ? 2 : actionTone(item) === 'hold' ? 1 : 0);
    return rank(a) - rank(b);
  });

  return (
    <>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <DomainBadge bookingTypeId={booking.booking_type_id} />
        <FadingTag value={`${booking.status_id}:${booking.status_label}`}>
          <StatusChip statusId={booking.status_id} label={booking.status_label} bookingTypeId={booking.booking_type_id} />
        </FadingTag>
        <Chip>{booking.booking_type_label}</Chip>
        <DepartmentChip booking={booking} />
        <Chip>{unitName(booking.unit_id)}</Chip>
        <FadingTag value={conflict || booking.has_conflict ? 'conflict' : null}><NeedsDecision /></FadingTag>
        <FadingTag value={booking.sync_state === 'pending' ? 'pending' : null}>
          <PendingExportTag feminine />
        </FadingTag>
      </div>

      {conflict ? (
        <ConflictBanner booking={booking} onResolve={can('sync.operate') ? () => setResolving(true) : undefined} />
      ) : null}

      <section className="panel">
        <header>
          <h2>{routeType ? 'מסלול הבקשה' : 'מסלול האישור'}</h2>
          <span className="hint">
            {booking.stage_label}
            {openText(booking)}
            {booking.stage_due_at && booking.stage !== 'closed' ? ` · מועד התחקיר: ${fmtDateTime(booking.stage_due_at)}` : ''}
          </span>
        </header>
        <div className="body">
          <Rail booking={booking} catalog={catalog} />
          <StageTimeline history={history} closed={booking.stage === 'closed'} />
          {isHoldStatus(booking.status_id, booking.booking_type_id) ? (
            <Notice tone="warn">{booking.status_label}. הקריאה נשארת באותו שלב: {booking.stage_label}.</Notice>
          ) : null}
          {isCancellationRequest(booking.status_id) ? (
            <Notice>
              המבקש ביקש לבטל את ההזמנה.
              {actions.map((action) => (action.direction === 'reject' ? ` דחיית הביטול תחזיר אותה לסטטוס "${statusLabel(action.status_id)}".` : ' אישור הביטול יסגור אותה.'))}
            </Notice>
          ) : null}
          {routeType ? <HandlerBlock booking={booking} /> : null}
          {actions.length > 0 ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--line-2)' }}>
              {actions.map((action) => (
                <Button
                  key={action.status_id}
                  variant={actionVariant(action)}
                  disabled={actionBlock(booking, action).disabled}
                  data-tip={actionBlock(booking, action).tip}
                  onClick={() => status.start(booking, action)}
                >
                  {action.label}
                </Button>
              ))}
            </div>
          ) : (
            <p className="small muted" style={{ margin: '14px 0 0' }}>
              {booking.stage === 'closed'
                ? 'הקריאה סגורה. אין פעולות זמינות.'
                : routeType
                  ? `${canAct ? 'אין לך פעולה זמינה בשלב הזה.' : 'בתפקידך את/ה צופה בקריאה.'} הקריאה בשלב "${booking.stage_label}"; רק בעל התפקיד שתורו במסלול יכול להעביר אותה כעת.`
                  : `${canAct ? 'אין לך פעולה זמינה בשלב הזה.' : 'בתפקידך את/ה צופה בקריאה ואינך מאשר/ת אותה.'} הקריאה ממתינה ל${(booking.stage !== 'realization' && topicHandlerName(booking.booking_type_id)) || STAGE_SHORT[booking.stage] || 'גורם אחר'}, ורק בעל התפקיד שהתור שלו במסלול יכול לאשר או לדחות אותה כעת.`}
            </p>
          )}
        </div>
      </section>

      <div className="cols2">
        <section className="panel">
          <header>
            <h2>פרטי הקריאה</h2>
            {webOnly ? null : <span className="hint" style={{ marginInlineStart: 'auto' }}>עדכון תאריך ושעה מתבצע באפליקציית המובייל בלבד.</span>}
          </header>
          <div className="body">
            <dl className="kv">
              <BookingRequester booking={booking} />
              <dt>נפתחה בתאריך</dt>
              <dd>{fmtDateTime(booking.opened_at)}</dd>
              <dt>שינוי סטטוס אחרון</dt>
              <dd>
                {fmtDateTime(booking.status_changed_at)} <SourceTag source={booking.status_source} />
              </dd>
              {booking.vice_approver ? (
                <>
                  <dt>{booking.booking_type_id === 5 ? ROLE_NAME.barber : ROLE_NAME.vice_approver}</dt>
                  <dd>
                    {booking.vice_approver.full_name ?? booking.vice_approver.personal_id}
                    {booking.vice_approver.phone ? <> · <PhoneText value={booking.vice_approver.phone} /></> : null}
                  </dd>
                </>
              ) : null}
              <BookingAnswers values={requesterValues} />
            </dl>
          </div>
        </section>

        <div className="drawer-stack">
        <BookingComments booking={booking} />

        <section className="panel">
          <header>
            <h2>היסטוריית סטטוסים</h2>
            <span className="hint">{webOnly ? 'כולל מעברים אוטומטיים' : 'כולל פעולות שבוצעו באפליקציה'}</span>
          </header>
          <div className="body">
            <ol className="timeline">
              {history.map((entry, index) => {
                const dwell = hoursUntilNext(history, index);
                const actor = actorOf(entry);
                return (
                  <li key={index}>
                    <div className="t1">
                      <b>{entry.status_label}</b>
                      <SourceTag source={entry.source} />
                      <span className="when">{fmtDateTime(entry.occurred_at)}</span>
                    </div>
                    <div className="small muted">
                      {entry.action_label ?? ''}
                      {actor ? ` · ${actor}` : ''}
                      {dwell !== null && dwell > 0 ? ` · שהתה בסטטוס ${fmtHours(dwell)}` : ''}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
        </div>
      </div>

      {handlerFields.length ? (
        <HandlerFieldsPanel
          key={booking.version}
          booking={booking}
          title={sectionLabel('handler', catalog)}
          hint={handlerFields.some((field) => field.can_edit) ? 'ניתן לעדכן בשלב זה' : booking.stage === 'closed' ? undefined : 'לצפייה בלבד בשלב זה'}
        />
      ) : null}

      {attachments.length > 0 ? <AttachmentsPanel attachments={attachments} /> : null}

      {booking.audit ? (
        <section className="panel">
          <header>
            <h2>היסטוריית שינויים בקריאה</h2>
          </header>
          <DataTable
            head={false}
            rows={booking.audit.map((row, index) => ({ row, key: `${row.correlation_id ?? row.occurred_at}-${index}` }))}
            rowKey={(entry) => entry.key}
            emptyRow={<span className="muted">אין רשומות</span>}
            columns={[
              { id: 'when', className: 'small', cell: ({ row }) => fmtDateTime(row.occurred_at) },
              { id: 'what', cell: ({ row }) => auditSentence(row, { typeName, unitName, departmentName, statusName: statusLabel }, { serial: booking.serial_number, bookingTypeId: booking.booking_type_id }) },
              { id: 'result', cell: ({ row }) => (row.result === 'success' ? null : <Chip tone={row.result === 'denied' ? 'warn' : 'bad'}>{row.result === 'denied' ? 'נדחה' : 'נכשל'}</Chip>) },
            ]}
          />
        </section>
      ) : null}

      {status.dialog}
      {resolving ? <ResolveConflictDialog booking={booking} onClose={() => setResolving(null)} /> : null}
    </>
  );
}

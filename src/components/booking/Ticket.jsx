'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Chip, NeedsDecision, StatusChip } from '@/components/ui/Chips';
import { PendingExportTag } from '@/components/ui/PendingExportTag';
import { Icon } from '@/components/ui/Icon';
import { RowConflictDialog } from '@/features/bookings/RowConflictDialog';
import { rowLook } from '@/features/bookings/seen';
import { useBookingDrawer } from '@/features/bookings/useBookingDrawer';

import { actionVariant, domainColor, STAGE_SHORT } from '@/lib/labels';
import { fmtDateTime } from '@/lib/format';
import { DRAWER_EXIT_MS, prefersReducedMotion, ROW_STAMP_MS } from '@/lib/motion';
import { usePresence } from '@/components/ui/usePresence';
import { useSession } from '@/providers/SessionProvider';
import { actionBlock, hasOpenConflict, orderedActions } from '@/lib/booking-actions';
import { isCancellationRequest, isHoldStatus } from '@/lib/booking-workflow';
import { hasOwnRoute } from '@/lib/routeTypes';
import { DepartmentChip } from './DepartmentChip';
import { DomainBadge } from './DomainBadge';
import { revealBesideDrawer } from './drawerReveal';
import { AgeBar, MiniRoute } from './RouteViz';
import { useLeave, useArrive } from './ticketMotion';
import { topicBooking, topicHandlerName } from '@/lib/topicTypes';
import { useWindowMeasure } from '@/components/ui/useWindowMeasure';
import { FitText } from '@/components/ui/FitText';
import { ownerLabel } from '@/lib/booking-owner';

function useCoveredBox(ref, selected) {
  const [box, setBox] = useState(null);
  const [wasSelected, setWasSelected] = useState(selected);
  if (wasSelected !== selected) {
    setWasSelected(selected);
    if (!selected) setBox(null);
  }
  useWindowMeasure(Boolean(selected), () => {
    const row = ref.current;
    const drawer = document.querySelector('.drawer[role="dialog"]');
    const bounds = row?.getBoundingClientRect();
    const width = drawer ? document.documentElement.clientWidth - drawer.offsetWidth : 0;
    const page = row?.closest('.page');
    const left = page ? page.getBoundingClientRect().left + parseFloat(getComputedStyle(page).paddingLeft) : 12;
    const previewWidth = width - left;
    const next = bounds && previewWidth > 36
      ? { drawer, top: bounds.top, height: bounds.height, width: previewWidth, gap: width - bounds.right }
      : null;
    setBox((previous) => (next === previous || (
      next && previous && next.drawer === previous.drawer && next.top === previous.top
      && next.height === previous.height && next.width === previous.width && next.gap === previous.gap
    ) ? previous : next));
  }, [ref, selected], { followMs: 320, observe: ref });
  return selected ? box : null;
}

export function Ticket({ booking: given, index = null, showActions = true, onAction, outcome, entering = false, showSelectedIdentity = true, select, focused = false }) {
  const booking = topicBooking(given);
  const { catalog, me, unitName, can } = useSession();
  const canResolve = hasOpenConflict(booking) && can('sync.operate');
  const [resolving, setResolving] = useState(false);
  const drawer = useBookingDrawer();
  const ref = useRef(null);
  useLeave(ref, outcome);
  useArrive(ref, entering);
  const actions = orderedActions(booking);
  const routeType = hasOwnRoute(booking.booking_type_id);
  const owner = ownerLabel(booking) || '—';
  const personalNumber = booking.owner_name && booking.owner_personal_number ? booking.owner_personal_number : null;
  const open = () => drawer.open(booking.uuid ?? booking.serial_number);
  const selected = drawer.matches(booking) && !outcome;
  const look = rowLook(booking);
  const serial = <span className="serial">מספר קריאה <bdi>{booking.serial_number}</bdi></span>;
  const lingering = usePresence(selected, DRAWER_EXIT_MS);
  const lifted = selected || (lingering.closing && !outcome && drawer.key == null);
  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
  }, [selected]);
  useEffect(() => {
    if (focused) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [focused]);
  const covered = useCoveredBox(ref, selected && showSelectedIdentity);
  const previewRef = useRef(null);
  const drawerElement = covered?.drawer;
  useLayoutEffect(() => {
    const preview = previewRef.current;
    const expansion = revealBesideDrawer(preview, drawerElement, { inset: Number(preview?.dataset.revealInset), insideDrawer: true });
    return () => expansion?.cancel();
  }, [drawerElement]);

  const identity = (preview) => (
    <>
      <DomainBadge bookingTypeId={booking.booking_type_id} />
      <div className="ticket-summary">
        <div className="t1">
          {preview ? (
            <span>{owner} {personalNumber ? <span className="owner-pn">מ״א <bdi>{personalNumber}</bdi></span> : null} {serial}</span>
          ) : (
            <button
              type="button"
              className="ticket-open"
              aria-label={`פתיחת קריאה ${booking.serial_number}${look === 'new' ? ', חדשה' : ''}, ${owner}, ${booking.booking_type_label}, ${booking.status_label}`}
              onClick={open}
            >
              {owner} {personalNumber ? <span className="owner-pn">מ״א <bdi>{personalNumber}</bdi></span> : null} {serial}
            </button>
          )}
          {look === 'new' ? <span className="tag new">חדשה</span> : null}
          {booking.attachments_count > 0 ? (
            <span className="clip" data-tip={`${booking.attachments_count} קבצים מצורפים`}>
              <Icon name="clip" />
              {booking.attachments_count}
            </span>
          ) : null}
          {booking.has_conflict || booking.sync_state === 'conflict' ? <NeedsDecision /> : null}
          {isHoldStatus(booking.status_id, booking.booking_type_id) || isCancellationRequest(booking.status_id) ? <StatusChip statusId={booking.status_id} label={booking.status_label} bookingTypeId={booking.booking_type_id} /> : null}
          {booking.sync_state === 'pending' ? <PendingExportTag feminine /> : null}
        </div>
        <div className="t2">
          <span>{booking.booking_type_label}</span>
          <DepartmentChip booking={booking} />
          {me.is_super_admin && booking.unit_id ? <span>· {unitName(booking.unit_id)}</span> : null}
          <span>·</span>
          <MiniRoute booking={booking} catalog={catalog} />
          <span>{booking.stage === 'closed' ? booking.status_label : (booking.stage !== 'realization' && topicHandlerName(booking.booking_type_id)) || STAGE_SHORT[booking.stage]}</span>
          {routeType && booking.stage !== 'closed' ? (
            <>
              <span>·</span>
              <span>{booking.handler_name ? `מטפל: ${booking.handler_name}` : 'ללא מטפל'}</span>
            </>
          ) : null}
          {booking.stage_due_at && booking.stage !== 'closed' ? (
            <>
              <span>·</span>
              <span>תחקיר {fmtDateTime(booking.stage_due_at)}</span>
            </>
          ) : null}
        </div>
      </div>
    </>
  );
  const side = (
    <div className={`side${showActions && onAction ? ' with-actions' : ''}${booking.stage === 'closed' ? ' closed-status' : ''}`}>
      {booking.stage === 'closed' ? <StatusChip statusId={booking.status_id} label={booking.status_label} bookingTypeId={booking.booking_type_id} /> : <AgeBar booking={booking} />}
      {showActions && onAction && canResolve ? (
        <div className="acts">
          <Button size="sm" variant="primary" className="acts-wide" onClick={() => setResolving(true)}>
            להכרעה
          </Button>
        </div>
      ) : showActions && booking.actions.length > 0 && onAction ? (
        <div className="acts">
          {actions.slice(0, 2).map((action) => (
            <Button
              key={action.status_id}
              size="sm"
              variant={actionVariant(action)}
              disabled={actionBlock(booking, action).disabled}
              data-tip={actionBlock(booking, action).tip}
              onClick={() => onAction(booking, action)}
            >
              <FitText>{action.label}</FitText>
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );

  return (
    <>
      <div
        ref={ref}
        className={`ticket${look ? ` ${look}` : ''}${index ? ' indexed' : ''}${select ? ' selectable' : ''}${select?.checked ? ' picked' : ''}${outcome ? ` leaving ${outcome}` : ''}${lifted ? ' selected' : ''}${focused ? ' kbd-focus' : ''}${selected && !showSelectedIdentity ? ' hide-selected-identity' : ''}${covered ? ' covered' : ''}`}
        aria-current={selected ? 'true' : focused ? 'location' : undefined}
        aria-hidden={outcome || covered ? true : undefined}
        inert={covered ? true : undefined}
        style={{ '--dc': domainColor(booking.booking_type_id), '--stamp-ms': `${ROW_STAMP_MS}ms` }}
        onClick={(event) => {
          if ((event.target).closest('button, a, label, input')) return;
          open();
        }}
      >
        {select ? (
          <Checkbox
            className="ticket-pick"
            tip={select.tip}
            checked={select.checked}
            disabled={select.disabled}
            aria-label={`בחירת קריאה ${booking.serial_number} לפעולה משותפת`}
            onChange={select.onChange}
          />
        ) : null}
        {index ? <span className="ticket-index">{index}</span> : null}
        {identity(false)}
        {side}
        {outcome ? (
          <span className="ticket-stamp">
            <Icon name={outcome === 'ok' ? 'check' : 'x'} />
          </span>
        ) : null}
      </div>
      {resolving ? <RowConflictDialog row={booking} onClose={() => setResolving(false)} /> : null}
      {covered ? createPortal(
        <div
          ref={previewRef}
          data-reveal-inset={Math.max(32, covered.gap)}
          className={`ticket ticket-copy${covered.width < 500 ? ' compact' : ''}`}
          style={{
            '--row-top': `${covered.top}px`,
            '--row-height': `${covered.height}px`,
            '--preview-width': `${covered.width}px`,
          }}
        >
          {identity(true)}
          {covered.width >= 500 ? side : null}
        </div>,
        covered.drawer,
      ) : null}
    </>
  );
}

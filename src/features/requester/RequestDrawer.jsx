'use client';

import { useQuery } from '@tanstack/react-query';
import { RequesterRows } from '@/components/booking/RequesterRows';
import { SerialTitle } from '@/components/booking/SerialTitle';
import { Fragment, useState } from 'react';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { ApprovalTrack, withTimes } from '@/components/booking/RouteViz';
import { Chip, StatusChip } from '@/components/ui/Chips';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState, ErrorNotice, Loading, Notice } from '@/components/ui/Feedback';
import { AttachmentsPanel } from '@/features/bookings/Attachments';
import { isFinishedStatus, progressRoute } from '@/features/bookings/route';
import { CLOSED_STATUS_IDS } from '@/lib/api/endpoints';
import { usePresence } from '@/components/ui/usePresence';
import { holdDescription, isHoldStatus } from '@/lib/booking-workflow';
import { fmtDate, fmtDateTime } from '@/lib/format';
import { ROLE_NAME } from '@/lib/labels';
import { SECTION_LABELS } from '@/lib/routeTypes';
import { requesterWaitsForDetails, shownDetail, SUPPLIER_DETAILS } from '@/lib/supplier-details';
import { daysSince, fetchRequestDetails, isRejectedRequest, parseDay, requestDecisionText, requestRoute, waitedLabel } from './requesterData';
import { Celebration } from './Celebration';
import { REQUESTER_KEY, useCatalog } from './useRequester';
import { CommentsPanel } from '@/components/booking/CommentsPanel';
import { StepperNav, useStepKeys } from '@/components/booking/StepperNav';

function valueText(value) {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'כן' : 'לא';
  if (Array.isArray(value)) return value.map(valueText).filter((text) => text !== '—').join(', ') || '—';
  if (typeof value === 'object') return valueText(value.display_name ?? value.name ?? value.value ?? null);
  return String(value);
}

const when = (value) => {
  if (!value) return '—';
  if (/^\d{1,2}[/.]\d{1,2}[/.]\d{2,4}$/.test(String(value).trim())) {
    const day = parseDay(value);
    return day ? fmtDate(day) : String(value);
  }
  const text = fmtDateTime(value);
  return text === '—' ? String(value) : text;
};

function RequestStepper({ row, rows, onGo }) {
  const index = rows.findIndex((candidate) => candidate.id === row.id);
  const previous = index > 0 ? rows[index - 1] : null;
  const next = index >= 0 && index < rows.length - 1 ? rows[index + 1] : null;

  useStepKeys(true, () => previous && onGo(previous), () => next && onGo(next));

  if (index < 0 || rows.length < 2) return null;

  return (
    <StepperNav
      index={index}
      count={rows.length}
      onPrevious={() => onGo(previous)}
      onNext={() => onGo(next)}
      canPrevious={Boolean(previous)}
      canNext={Boolean(next)}
    />
  );
}

const CELEBRATION_EXIT_MS = 450;

function routeOfRequest(details, bookingTypeId) {
  const { statusId, statusName, progress, parkedStatusId, passedStations } = details;
  if (!progress) return requestRoute(statusId, bookingTypeId, parkedStatusId, passedStations);
  return progressRoute(progress, CLOSED_STATUS_IDS.includes(Number(statusId)) && !isFinishedStatus(statusId) ? statusName : null);
}

function ProgressRail({ route, statusId, label, since, celebrate = false, onCelebrated }) {
  const { stations, here, mode, waitsFor } = route;
  const waited = mode === 'here' || mode === 'hold' ? waitedLabel(daysSince(since)) : '';
  const presence = usePresence(Boolean(celebrate), CELEBRATION_EXIT_MS);
  const [lastCelebration, setLastCelebration] = useState(celebrate);
  if (celebrate && celebrate !== lastCelebration) setLastCelebration(celebrate);
  return (
    <ApprovalTrack stations={withTimes(stations, here)} here={here} mode={mode} waitsFor={waitsFor} label={`${stations[here]?.label ?? ''}, ${label}`}>
      {waitsFor ? null : <span className="sub">{mode === 'finished' ? 'הושלמה' : label}</span>}
      {waited ? <span className="rq-waited">{waited}</span> : null}
      {presence.mounted && lastCelebration ? <Celebration key={lastCelebration} className={`on-station${presence.closing ? ' leaving' : ''}`} rejected={isRejectedRequest(statusId)} onDone={() => onCelebrated?.()} /> : null}
    </ApprovalTrack>
  );
}

function ValueRows({ items }) {
  return items.map((item, index) => (
    <Fragment key={`${item.label}-${index}`}>
      <dt className={item.depth ? 'sub' : undefined} style={item.depth > 1 ? { paddingInlineStart: item.depth * 14 } : undefined}>
        {item.label}
      </dt>
      <dd className={item.depth ? 'sub' : undefined}>{item.group ? '' : valueText(item.value)}</dd>
    </Fragment>
  ));
}

function SupplierDetails({ details, statusId }) {
  const waits = requesterWaitsForDetails(details, statusId);
  if (!details?.length && !waits) return null;
  return (
    <section className="panel">
      <header><h2>{SUPPLIER_DETAILS}</h2></header>
      <div className="body">
        {waits ? (
          <span className="muted">הפרטים עוד לא מולאו. הם יופיעו כאן אחרי שמפקד התחום ימלא אותם.</span>
        ) : (
          <dl className="kv">
            {details.map((detail) => (
              <Fragment key={detail.name}>
                <dt>{detail.label}</dt>
                <dd><bdi>{shownDetail(detail)}</bdi></dd>
              </Fragment>
            ))}
          </dl>
        )}
      </div>
    </section>
  );
}

export function RequestDrawer({ row, rows = [], onGo, onClose, celebrate = false, onCelebrated }) {
  const query = useQuery({
    queryKey: [...REQUESTER_KEY, 'request', row.id],
    queryFn: ({ signal }) => fetchRequestDetails(row, signal),
    gcTime: 0,
    refetchOnMount: 'always',
    retry: false,
  });
  const details = query.data;
  const catalog = useCatalog();
  const typeImg = (catalog.data?.topics ?? []).flatMap((topic) => topic.groups.flatMap((group) => group.types)).find((type) => type.id === row.bookingTypeId)?.img ?? null;
  const route = details ? routeOfRequest(details, row.bookingTypeId) : null;
  const decision = details ? requestDecisionText({ ...row, statusId: details.statusId, parkedStatusId: details.parkedStatusId }) : null;
  const onHold = details ? isHoldStatus(details.statusId, row.bookingTypeId) : false;
  const requesterValues = details?.values.filter((item) => item.section !== 'handler') ?? [];
  const handlerValues = details?.values.filter((item) => item.section === 'handler') ?? [];

  return (
    <Drawer
      label={`קריאה ${row.serial}`}
      onClose={onClose}
      scrollKey={row.id}
      tools={onGo ? <RequestStepper row={row} rows={rows} onGo={onGo} /> : undefined}
      title={
        <>
          <SerialTitle serial={row.serial} />
        </>
      }
    >
      {query.isError ? (
        query.error?.status === 404 || query.error?.status === 403 ? (
          <EmptyState title="הקריאה לא נמצאה">ייתכן שהיא נמחקה או שאינה שייכת לך.</EmptyState>
        ) : (
          <ErrorNotice error={query.error} title="לא ניתן להציג את הקריאה." onRetry={() => void query.refetch()} />
        )
      ) : query.isPending ? (
        <Loading rows={10} />
      ) : (
        <div className="rq-drawer">
          <div className="rq-drawer-top">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {typeImg ? <span className="rq-drawer-pic"><img src={typeImg} alt="" /></span> : <DomainBadge bookingTypeId={row.bookingTypeId} />}
            <StatusChip statusId={details.statusId} label={details.statusName} />
            <Chip>{row.typeName}</Chip>
          </div>

          <section className="panel">
            <header>
              <h2>איפה הקריאה עומדת</h2>
              <span className="hint">{(!onHold && decision) || details.statusName} · שלב {route.here + 1} מתוך {route.stations.length}</span>
            </header>
            <div className="body">
              <ProgressRail route={route} statusId={details.statusId} label={details.statusName} since={details.updatedAt || details.createdAt} celebrate={celebrate} onCelebrated={onCelebrated} />
            </div>
          </section>

          {details.statusMessage || onHold ? (
            <Notice tone={onHold ? 'warn' : ''}>
              {details.statusMessage || holdDescription(details.statusId)}
              {onHold && decision ? `. הקריאה נשארת באותו שלב: ${decision}.` : null}
            </Notice>
          ) : null}

          <SupplierDetails details={details.supplierDetails} statusId={details.statusId} />

          <div className="cols2">
            <section className="panel">
              <header><h2>פרטי הקריאה</h2></header>
              <div className="body">
                <dl className="kv">
                  {details.requester ? <RequesterRows name={details.requester.name} personalNumber={details.requester.personalNumber} personalId={details.requester.personalId} phone={details.requester.phone} /> : null}
                  <dt>נפתחה בתאריך</dt>
                  <dd>{when(details.createdAt)}</dd>
                  {details.updatedAt && when(details.updatedAt) !== when(details.createdAt) ? (
                    <>
                      <dt>עדכון אחרון</dt>
                      <dd>{when(details.updatedAt)}</dd>
                    </>
                  ) : null}
                  {details.viceApprover ? (
                    <>
                      <dt>{row.bookingTypeId === 5 ? ROLE_NAME.barber : ROLE_NAME.vice_approver}</dt>
                      <dd>{details.viceApprover}</dd>
                    </>
                  ) : null}
                  {details.handler ? (
                    <>
                      <dt>מטפל</dt>
                      <dd>{details.handler}</dd>
                    </>
                  ) : null}
                  <ValueRows items={requesterValues} />
                </dl>
                {handlerValues.length ? (
                  <>
                    <h3 className="rq-drawer-sub">{SECTION_LABELS.handler}</h3>
                    <dl className="kv">
                      <ValueRows items={handlerValues} />
                    </dl>
                  </>
                ) : null}
              </div>
            </section>

            <CommentsPanel comments={details.comments.map((comment) => ({ id: comment.id, author: comment.author || 'מערכת', when: when(comment.createdAt), text: comment.text }))} />
          </div>

          {details.files.length ? <AttachmentsPanel attachments={details.files} /> : null}
        </div>
      )}
    </Drawer>
  );
}

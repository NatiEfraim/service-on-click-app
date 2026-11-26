'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { Ticket } from '@/components/booking/Ticket';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { Seg } from '@/components/ui/Controls';
import { EmptyState, ErrorNotice, Loading } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { SmoothSize } from '@/components/ui/SmoothSize';
import { Stat } from '@/components/ui/Stat';
import { usePublishDrawerList } from '@/features/bookings/drawerList';
import { useStatusAction } from '@/features/bookings/useStatusAction';
import { TargetDialog } from '@/features/targets/TargetDialog';
import { insightsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

import { fmtAgo, fmtDateTime, fmtLongHours } from '@/lib/format';
import { DEFAULT_TARGET_HOURS } from '@/lib/targets';
import { isTopicType } from '@/lib/topicTypes';
import { hasOwnRoute, routeHandlerStages, routeStages } from '@/lib/routeTypes';
import { STAGE_COLOR, STAGE_ORDER, STAGE_SHORT } from '@/lib/labels';
import { homeKind, isCommander } from '@/lib/nav';
import { useArrivals } from '@/lib/useArrivals';
import { useHeldHeight } from '@/lib/useHeldHeight';
import { useSetSearchParams } from '@/lib/useSetSearchParams';
import { useSession } from '@/providers/SessionProvider';import { indexStages, Pipeline, TrendChart, worstStage } from './charts';
import { ALL_WINDOW_DAYS, APPROVAL_STAGES, DEFAULT_WINDOW_DAYS, pipelineStagesFor, STAT_COLOR, WINDOWS } from './constants';
import { BarberStatusSummary } from './BarberStatusSummary';
import { StageBars } from './StageBars';
import { FullAnalysis } from './FullAnalysis';
import { StatusBars } from './StatusBars';
import { bookingKey } from '@/features/bookings/useBookingDrawer';

/** The holds on a third party (the API's supplier stages) and the statuses behind them, for the overdue card's second half. */
const THIRD_PARTY_STAGES = [
  { id: 'supplier_files', label: 'קבצים מהלקוח' },
  { id: 'supplier_approval', label: 'אישור ספק' },
  { id: 'supplier_number', label: 'מספר ספק' },
];
const THIRD_PARTY_STATUSES = [8, 9, 10];

const ACTIVITY_ROLES = [
  { id: 'approver', label: 'מפקד תחום' },
  { id: 'vice_approver', label: 'מש"ק תחום' },
];

/** The icons of a route owner's stage cards, in the route's order (the clearance grant has four steps, the service desk two). */
const ROUTE_STAGE_ICONS = ['users', 'calendar', 'check', 'shield'];

/** What the last action was, in words: a status change names the new status, an edit says the details were updated. */
function actionText(action, statusLabel) {
  if (action.action === 'booking.status_change' && action.status_id) return `העביר את קריאה ${action.serial} ל"${statusLabel(action.status_id)}"`;
  if (action.action === 'booking.values.update') return `עדכן פרטים בקריאה ${action.serial}`;
  return `פעל בקריאה ${action.serial}`;
}

/** Camp commander only (the API sends it to no one else): when the domain's approver and vice approver last looked and acted. */
function LastActivity({ activity, statusLabel }) {
  return (
    <ul className="last-activity" style={{ listStyle: 'none', margin: '6px 0 0', padding: 0, display: 'grid', gap: 2, fontSize: 13, color: 'var(--ink-2)' }}>
      {ACTIVITY_ROLES.map(({ id, label }) => {
        const { last_view: view, last_action: action } = activity[id] ?? {};
        return (
          <li key={id}>
            <strong style={{ color: 'var(--ink)' }}>{label}</strong>
            {' · '}
            {view ? <span title={fmtDateTime(view.at)}>{view.name} צפה {fmtAgo(view.at)}</span> : 'עדיין לא צפה בתחום'}
            {' · '}
            {action ? <span title={fmtDateTime(action.at)}>פעולה אחרונה: {action.name} {actionText(action, statusLabel)}, {fmtAgo(action.at)}</span> : 'אין פעולות בתחום'}
          </li>
        );
      })}
    </ul>
  );
}

function parseTypes(raw) {
  return (raw ?? '')
    .split(',')
    .map((part) => Number(part))
    .filter((n) => Number.isInteger(n) && n > 0);
}

/** Dashboard of one service domain (or all of a commander's domains), in six blocks; the detailed analysis opens on demand. */
export function DomainDashboard() {
  const router = useRouter();
  const search = useSearchParams();
  const setParams = useSetSearchParams();
  const { me, typeName, catalog } = useSession();
  const action = useStatusAction({ animateOut: true });
  const [targetOpen, setTargetOpen] = useState(false);
  const [full, setFull] = useState(false);

  const types = useMemo(() => parseTypes(search.get('types')), [search]);
  const days = WINDOWS.some((w) => w.value === search.get('days')) ? Number(search.get('days')) : DEFAULT_WINDOW_DAYS;

  const params = { types, days };
  const query = useQuery({ queryKey: keys.domainDashboard(params), queryFn: ({ signal }) => insightsApi.domainDashboard(params, signal), placeholderData: (previous) => previous });
  const overview = useQuery({ queryKey: keys.overview, queryFn: ({ signal }) => insightsApi.overview(signal), staleTime: 60_000 });
  // a booking that moves up into "the oldest" after a decision opens its room and fades in
  const arrivals = useArrivals((query.data?.oldest ?? []).map((row) => row.serial_number));
  // the side panel's ‹ › step through the requests listed here (the oldest ones)
  usePublishDrawerList((query.data?.oldest ?? []).map(bookingKey));
  // the card keeps its size: when a row leaves, the ones below move up and the next fills the bottom
  const holdOldest = useHeldHeight();

  if (query.isPending) return <Loading rows={10} />;
  if (query.isError) return <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />;

  const data = query.data;
  const single = data.booking_type_ids.length === 1 ? data.booking_type_ids[0] : null;
  const typesParam = single ? `&types=${data.booking_type_ids.join(',')}` : '';
  const info = indexStages(data.stages);
  const ordered = STAGE_ORDER.map((id) => info[id]).filter((s) => Boolean(s));
  const worst = worstStage(data.stages);  const scale = Math.max(1, ...ordered.map((s) => s.p90_hours ?? 0)) * 1.15;
  const pct = (hours) => `${Math.min(100, ((hours ?? 0) / scale) * 100)}%`;
  const awaitingApproval = APPROVAL_STAGES.reduce((sum, id) => sum + (data.by_stage[id] ?? 0), 0);
  // waiting on someone outside: files from the customer, the supplier's approval or its number (statuses 8, 9, 10)
  // only domains whose route has a third-party step (a supplier or a customer: statuses 8-10) show that card
  const hasThirdParty = data.booking_type_ids.some((id) => (catalog?.booking_type_statuses?.[String(id)] ?? []).some((status) => THIRD_PARTY_STATUSES.includes(status)));
  const thirdPartyCounts = THIRD_PARTY_STAGES.map(({ id, label }) => ({ label, count: data.by_stage[id] ?? 0 }));
  const thirdParty = {
    total: thirdPartyCounts.reduce((sum, part) => sum + part.count, 0),
    parts: thirdPartyCounts.filter((part) => part.count > 0).map((part) => `${part.count} ${part.label}`),
  };

  const canGoBack = homeKind(me) === 'tiles';
  // the commanders (a camp's, the service desk's) and the system admin review the system; the others see their work only (see the return)
  const isManager = Boolean(me.is_super_admin || isCommander(me));
  // the vice approver: their work only, the count in the list's title
  const handlerView = !isManager && Boolean(me.is_handler_only);
  // only types with a route of their own (lib/routeTypes: the clearance grant, the service desk): their steps stand in for the approval stages
  const routeOnly = data.booking_type_ids.length > 0 && data.booking_type_ids.every((id) => hasOwnRoute(id, catalog));
  const routeStageIds = routeOnly ? routeStages(data.booking_type_ids[0], catalog) : [];
  // a handler's own stage on the approval route: the control officer's (רמ"ד תו"ב) when that is the role they hold here, else the מש"ק תחום's
  const isControlOfficer = data.booking_type_ids.some((id) => me.permissions.some((permission) => permission === `transportation_control_officer_${id}` || permission === `out_unit_food_control_officer_${id}` || permission === `in_unit_food_control_officer_${id}`))
    && !data.booking_type_ids.some((id) => me.permissions.includes(`vice_approver_${id}`));
  const handlerStage = isControlOfficer ? 'control_officer' : 'vice_approver';
  // the stages where the handlers have the turn: a route's own (the coordinator's two, the representative's queue and handling), else their stage above
  const handlerStageIds = routeOnly ? routeHandlerStages(data.booking_type_ids[0], catalog) : [handlerStage];
  const myCount = handlerStageIds.reduce((sum, stage) => sum + (data.by_stage[stage] ?? 0), 0);
  // ביטחון מידע / תקשוב requests have no handling target (their own roles handle them): no target line, no target button
  const noTarget = data.booking_type_ids.length > 0 && data.booking_type_ids.every((id) => isTopicType(id));
  const canSetTarget = !noTarget && single !== null && me.capabilities['targets.manage'] && (me.is_super_admin || me.permissions.includes(`admin_${single}`));
  const targetText = data.target ? `יעד טיפול: ${fmtLongHours(data.target.target_hours)} מפתיחה ועד סגירה` : `יעד טיפול: ${fmtLongHours(DEFAULT_TARGET_HOURS)} מפתיחה ועד סגירה (ברירת מחדל)`;

  const goStage = (stage) => router.push(`/requests?view=open&stage=${stage}${typesParam}`);
  const goIds = (ids) => ids.length && router.push(`/requests?view=all&ids=${ids.join(',')}`);

  const opened = data.trend.reduce((sum, point) => sum + point.opened, 0);
  const closed = data.trend.reduce((sum, point) => sum + point.closed, 0);

  const attention = [
    { count: data.totals.needs_decision, title: 'קריאות דורשות הכרעה', text: 'הקריאה שונתה במקביל במערכת החיצונית.', tone: 'var(--bad)', href: `/requests?view=decide${typesParam}` },
    { count: data.totals.overdue, title: 'קריאות חורגות מיעד הטיפול', text: 'הזמן מפתיחה ארוך מהיעד שהוגדר לתחום.', tone: 'var(--bad)', href: `/requests?view=overdue${typesParam}` },
    { count: data.totals.stale, title: 'קריאות לא התקדמו מעל שבוע', text: 'לא נרשם בהן שינוי סטטוס 7 ימים ומעלה.', tone: 'var(--warn)', href: `/requests?view=open&sort=stage_age_hours&dir=desc${typesParam}` },
  ].filter((row) => row.count > 0);

  return (
    <>
      <div className="page-head">
        <div>
          {canGoBack ? (
            <Link href="/overview" className="btn sm ghost back">
              <Icon name="right" />
              חזרה למסך הראשי
            </Link>
          ) : null}
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {single ? <DomainBadge bookingTypeId={single} /> : null}
            {single ? typeName(single) : 'התחומים שלך'}
          </h1>
          <p>
            {single ? '' : `${data.booking_type_ids.map((id) => typeName(id)).join(', ')}. `}
            {noTarget ? null : `${targetText}.`}
          </p>
          {data.last_activity ? <LastActivity activity={data.last_activity} statusLabel={(id) => catalog?.statuses?.find((status) => status.id === id)?.display_name ?? `סטטוס ${id}`} /> : null}
        </div>
        <div className="actions">
          <Seg label="חלון זמן" options={WINDOWS} value={String(data.window_days)} onChange={(value) => setParams({ days: value })} />
          {canSetTarget ? (
            <Button icon="sliders" onClick={() => setTargetOpen(true)}>
              יעד טיפול
            </Button>
          ) : null}
        </div>
      </div>

      {single === 5 ? <BarberStatusSummary /> : null}

      {/* the system review (numbers, stages, analysis, trend) is for the camp commander and the system admin; the domain
          commander and the vice approver get their work: the bookings waiting, oldest first, and what needs attention */}
      {isManager ? (
      <>
      {/* 1. headline numbers - not for the barber: its status summary above already says it all */}
      {single === 5 ? null : (
      <div className="card stats stagger">
        <Stat index={0} icon="list" color={STAT_COLOR.open} label="קריאות פתוחות" value={data.totals.open} foot={`מתוך ${data.totals.total} בתחומים שלך`} onClick={() => router.push(`/requests?view=open${typesParam}`)} />
        <Stat index={1} icon="inbox" color={STAT_COLOR.awaiting} label="ממתינות להחלטת מאשרים" value={awaitingApproval} foot="בשלבי האישור" onClick={() => router.push(`/requests?view=open${typesParam}`)} />
        <Stat
          index={2}
          icon="alert"
          color={STAT_COLOR.overdue}
          bad={data.totals.overdue > 0}
          label="חורגות מיעד"
          value={data.totals.overdue}
          foot={data.target ? `מעל ${fmtLongHours(data.target.target_hours)} מפתיחה` : 'נספרות רק לפי יעד שהוגדר'}
          onClick={() => router.push(`/requests?view=overdue${typesParam}`)}
          side={
            me.is_handler_only || !hasThirdParty
              ? null
              : {
                  icon: 'clip',
                  color: STAGE_COLOR.supplier_approval,
                  label: 'ממתינות לצד שלישי',
                  value: thirdParty.total,
                  foot: thirdParty.parts.length ? thirdParty.parts.join(' · ') : 'ספק או לקוח',
                  // always opens the list (as the other cards do), even when empty: there the user sees nothing waits
                  onClick: () => router.push(`/requests?view=open&statuses=${THIRD_PARTY_STATUSES.join(',')}${typesParam}`),
                }
          }
        />
        {/* the API has no stalled filter: its open bookings, longest in their stage first ("הממתינות הכי הרבה זמן"), put them on top */}
        <Stat index={3} icon="pulse" color={STAT_COLOR.stale} label="ללא התקדמות" value={data.totals.stale} foot="יותר משבוע באותו שלב" onClick={() => router.push(`/requests?view=open&sort=stage_age_hours&dir=desc${typesParam}`)} />
      </div>
      )}

      {/* 2. where the bookings are */}
      <Card
        spaced
        title="מצב הטיפול לפי שלב"
        hint="לחיצה על שלב מציגה את הקריאות שבו"
        tools={
          <Button size="sm" variant="ghost" aria-expanded={full} onClick={() => setFull(!full)}>
            {full ? 'הסתרת הניתוח' : 'לניתוח המלא'}
          </Button>
        }
      >
        <Pipeline byStage={data.by_stage} analysis={info} onStage={goStage} stages={pipelineStagesFor(data.booking_type_ids, catalog)} />
        {worst ? (
          <div className="insight">
            <Icon name="alert" />
            <span>
              העומס הגבוה ביותר: <b>{STAGE_SHORT[worst.stage]}</b>. {worst.breached_open ?? 0} מתוך {worst.open_count} קריאות שממתינות שם עברו את יעד הטיפול.
            </span>
            <Button size="sm" onClick={() => goIds(worst.overdue_booking_ids.length ? worst.overdue_booking_ids : worst.open_booking_ids)}>
              הצגת הקריאות
            </Button>
          </div>
        ) : (
          <div className="insight calm">
            <Icon name="check" />
            <span>אין כרגע שלב שבו מצטברות קריאות חורגות.</span>
          </div>
        )}
      </Card>

      {/* open bookings by status: only when the API sends `open_by_status` (not on dev-nati yet) */}
      {data.open_by_status ? (
        <Card spaced title="קריאות פתוחות לפי סטטוס" hint="לחיצה על סטטוס מציגה את הקריאות בו">
          <StatusBars counts={data.open_by_status} onStatus={(id) => router.push(`/requests?view=open&statuses=${id}${typesParam}`)} />
        </Card>
      ) : null}

      <SmoothSize>{full ? <FullAnalysis data={data} ordered={ordered} pct={pct} goIds={goIds} /> : null}</SmoothSize>
      </>
      ) : null}

      {/* the owner of a route type (the קצין ביטחון מידע on the clearance grant): its steps, right to left; a click lists them */}
      {!isManager && !me.is_handler_only && routeOnly ? (
        <div className="card stats stagger">
          {routeStageIds.map((stage, index) => (
            <Stat key={stage} index={index} icon={ROUTE_STAGE_ICONS[index] ?? 'users'} color={STAGE_COLOR[stage]} label={STAGE_SHORT[stage]} value={data.by_stage[stage] ?? 0} foot={catalog?.stages?.find((candidate) => candidate.id === stage)?.label ?? ''} onClick={() => goStage(stage)} />
          ))}
        </div>
      ) : null}

      {/* the domain commander: where the bookings of their domains stand, by stage; a click lists them */}
      {!isManager && !me.is_handler_only && !routeOnly ? (
        <div className="card stats stagger">
          {/* in route order, right to left: yours, the vice approver's, a third party's, realization */}
          <Stat index={0} icon="shield" color={STAGE_COLOR.approver} label="בטיפולך" value={data.by_stage.approver ?? 0} foot="ממתינות להחלטתך" onClick={() => goStage('approver')} />
          <Stat index={1} icon="users" color={STAGE_COLOR.vice_approver} label='בטיפול מש"ק תחום' value={data.by_stage.vice_approver ?? 0} foot="ממתינות למש&quot;ק התחום" onClick={() => goStage('vice_approver')} />
          <Stat index={2} icon="clip" color={STAGE_COLOR.supplier_approval} label="בטיפול גורם צד שלישי" value={thirdParty.total} foot={thirdParty.parts.length ? thirdParty.parts.join(' · ') : 'ספק או לקוח'} onClick={() => router.push(`/requests?view=open&statuses=${THIRD_PARTY_STATUSES.join(',')}${typesParam}`)} />
          <Stat index={3} icon="check" color={STAGE_COLOR.realization} label="בשלב מימוש וסגירה" value={data.by_stage.realization ?? 0} foot="אושרו וממתינות למימוש" onClick={() => goStage('realization')} />
        </div>
      ) : null}

      {/* the vice approver has no cards: the count of the bookings in their hands is in the list's title */}
      <div className={handlerView ? 'grid g-7-5' : 'grid g-7-5 mt'}>
        {/* 3. oldest */}
        <Card
          title={
            handlerView ? (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                הקריאות שממתינות לך
                <span className="count" aria-label={`${myCount} קריאות בטיפולך`}>{myCount}</span>
              </span>
            ) : isManager ? 'הקריאות הוותיקות בתחומים שלך' : 'הקריאות שממתינות לך'
          }
          hint="הוותיקות קודם"
          tools={
            handlerView ? (
              <Button size="sm" variant="ghost" onClick={() => goStage(handlerStageIds[0] ?? handlerStage)}>
                לכל הקריאות
                <Icon name="left" />
              </Button>
            ) : undefined
          }
        >
          {data.oldest.length ? (
            <div className="tickets" ref={holdOldest}>
              {data.oldest.map((row) => (
                <Ticket key={row.serial_number} booking={row} onAction={action.start} outcome={action.outcomes[row.serial_number]} entering={arrivals.has(row.serial_number)} />
              ))}
            </div>
          ) : (
            <EmptyState title="אין קריאות פתוחות" />
          )}
        </Card>

        {/* 4. needs attention */}
        <Card title="דורש תשומת לב">
          {attention.length ? (
            <ul className="attn">
              {attention.map((row) => (
                <li key={row.title}>
                  <Link href={row.href}>
                    <i style={{ background: row.tone }} />
                    <span>
                      <b>
                        {row.count} {row.title}
                      </b>
                      <span className="small muted">{row.text}</span>
                    </span>
                    <Icon name="left" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="אין כרגע דבר שדורש טיפול" />
          )}
        </Card>
      </div>

      {/* one domain: the stage cards above already give its count per stage, so the by-domain bars would repeat them with
          a single bar - the chart takes the whole row instead; several domains: the bars compare them, beside the chart */}
      {isManager ? (
      <div className={single ? 'mt' : 'grid g-7-5 mt'}>
        {/* 5. open bookings by domain and stage (several domains only) */}
        {single ? null : (
        <Card title="קריאות פתוחות לפי תחום" hint="ולפי השלב שבו הן נמצאות">
          <SmoothSize>{overview.isPending ? <CardBody><Loading rows={4} /></CardBody> : <StageBars byTypeStage={overview.data?.by_type_stage ?? {}} onlyTypes={data.booking_type_ids} />}</SmoothSize>
        </Card>
        )}

        {/* 6. opened vs closed */}
        <Card title="נפתחו מול נסגרו" hint={data.window_days >= ALL_WINDOW_DAYS ? 'כל התקופה' : `${data.window_days} ימים אחרונים`}>
          <CardBody>
            <p style={{ margin: '0 0 10px' }}>
              נפתחו <b>{opened}</b> ונסגרו <b>{closed}</b> קריאות.{' '}
              {opened === closed ? 'מספר הקריאות הפתוחות לא השתנה.' : `מספר הקריאות הפתוחות ${opened > closed ? 'גדל' : 'קטן'} ב-${Math.abs(opened - closed)}.`}
            </p>
            <TrendChart points={data.trend} />
          </CardBody>
        </Card>
      </div>
      ) : null}

      {action.dialog}
      {targetOpen && single !== null ? <TargetDialog bookingTypeId={single} current={data.target} onClose={() => setTargetOpen(false)} /> : null}
    </>
  );
}


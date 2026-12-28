import { EXTERNAL_PARTY_STATUS, isCancellationRequest, isHoldStatus, isThirdPartyStatus } from '@/lib/booking-workflow';
import { hasOwnRoute, routeStatusLabel, routeSteps } from '@/lib/routeTypes';
import { topicHandlerName } from '@/lib/topicTypes';

const CONTROL_OFFICER_STATUSES = [14, 17, 18];
const BARBER_STATUS = 11;
const FINISHED_STATUSES = [5, 11, 105];

export const isFinishedStatus = (statusId) => FINISHED_STATUSES.includes(Number(statusId));

function routeStations(steps) {
  const received = { id: 'received', label: 'הוגשה' };
  if (!steps.length) return [received, { id: 'closed', label: 'סגירה' }];
  return [received, ...steps.slice(0, -1).map((step) => ({ id: step.stage ?? step.key, label: step.label })), { id: 'closed', label: steps[steps.length - 1].label }];
}

export function routeFor(booking, catalog, history) {
  if (hasOwnRoute(booking.booking_type_id, catalog)) return routeStations(routeSteps(booking.booking_type_id, catalog));
  const handler = topicHandlerName(booking.booking_type_id);
  if (handler) {
    return [
      { id: 'received', label: 'התקבלה' },
      { id: 'handler', label: handler },
      { id: 'realization', label: 'מימוש' },
      { id: 'closed', label: 'סגירה' },
    ];
  }
  const reachable = catalog?.booking_type_statuses?.[String(booking.booking_type_id)] ?? [];
  if (booking.stage === 'barber' || reachable.includes(BARBER_STATUS)) {
    return [
      { id: 'received', label: 'התקבלה' },
      { id: 'barber', label: 'הספר' },
      { id: 'closed', label: 'סגירה' },
    ];
  }
  const hasControlOfficer = booking.stage === 'control_officer' || reachable.some((id) => CONTROL_OFFICER_STATUSES.includes(id)) || (history ?? []).some((entry) => CONTROL_OFFICER_STATUSES.includes(entry.status_id));

  return [
    { id: 'received', label: 'התקבלה' },
    ...(hasControlOfficer ? [{ id: 'control_officer', label: 'רמ"ד תו"ב' }] : []),
    { id: 'vice_approver', label: 'מש"ק תחום' },
    { id: 'approver', label: 'מפקד תחום' },
    { id: 'realization', label: 'מימוש' },
    { id: 'closed', label: 'סגירה' },
  ];
}

export function routePosition(booking, stations) {
  let here = stations.findIndex((station) => station.id === booking.stage);
  let mode = 'here';

  if (booking.stage.startsWith('supplier')) {
    here = stations.findIndex((station) => station.id === 'approver');
    mode = 'hold';
  }
  const handlerAt = stations.findIndex((station) => station.id === 'handler');
  if (handlerAt >= 0 && booking.stage !== 'closed' && booking.stage !== 'realization') here = handlerAt;
  if (isHoldStatus(booking.status_id, booking.booking_type_id)) mode = 'hold';
  if (booking.stage === ('closed')) {
    here = stations.length - 1;
    mode = FINISHED_STATUSES.includes(booking.status_id) ? 'finished' : 'stopped';
  }
  return { here: Math.max(0, here), mode };
}

export function progressRoute(progress, stopped = null) {
  const rows = Array.isArray(progress) ? progress : [];
  const rejected = rows.find((row) => row.state === 'rejected') ?? (stopped ? { label: stopped, at: null } : null);
  const steps = rows.filter((row) => row.state !== 'rejected');
  const station = (row, index, count) => ({ id: index === 0 ? 'submitted' : index === count - 1 ? 'closed' : row.key, label: row.label, at: row.at ?? null });

  if (rejected) {
    const reached = steps.filter((row) => row.state === 'done' || (stopped && row.state === 'current'));
    const stations = [...reached.map((row, index) => station(row, index, reached.length + 1)), { id: 'closed', label: rejected.label, at: rejected.at ?? null }];
    return { stations: uniqueIds(stations), here: stations.length - 1, mode: 'stopped' };
  }

  const stations = uniqueIds(steps.map((row, index) => station(row, index, steps.length)));
  const current = steps.findIndex((row) => row.state === 'current');
  if (current >= 0) return { stations, here: current, mode: 'here' };
  const finished = steps.length > 0 && steps.every((row) => row.state === 'done');
  return { stations, here: Math.max(0, stations.length - 1), mode: finished ? 'finished' : 'here' };
}

function uniqueIds(stations) {
  const seen = new Map();
  return stations.map((station) => {
    const count = seen.get(station.id) ?? 0;
    seen.set(station.id, count + 1);
    return count ? { ...station, id: `${station.id}~${count}` } : station;
  });
}

export const THIRD_PARTY = 'third_party';

export function withThirdParty(statusId, route) {
  if (!isThirdPartyStatus(statusId) || route.mode !== 'hold') return route;
  const at = route.here + 1;
  const stations = [...route.stations.slice(0, at), { id: THIRD_PARTY, label: 'גורם צד שלישי' }, ...route.stations.slice(at)];
  return { ...route, stations, here: at, mode: 'hold' };
}

function senderStage(statusId, stations) {
  const id = Number(statusId);
  const hasControlOfficer = stations.some((station) => station.id === 'control_officer');
  if (id === 1 || id === 14) return hasControlOfficer ? 'control_officer' : 'vice_approver';
  if (id === 17 || id === 18) return 'vice_approver';
  if (id === 3) return 'realization';
  return 'approver';
}

export function withExternalParty(statusId, route, history, booking = null) {
  if (Number(statusId) !== EXTERNAL_PARTY_STATUS) return route;
  if (isHoldStatus(statusId, booking?.booking_type_id) && booking.stage !== 'external_party') return { ...route, branch: { label: 'גורם חיצוני' } };
  const moved = [...(history ?? [])].reverse().find((entry) => Number(entry.status_id) === EXTERNAL_PARTY_STATUS);
  const handler = booking?.vice_approver?.full_name;
  const byHandler = Boolean(handler && moved?.actor_name && moved.actor_name.trim() === handler.trim());
  const handlerAt = route.stations.findIndex((station) => station.id === 'vice_approver');
  if (byHandler && handlerAt >= 0) return { ...route, here: handlerAt, mode: 'branch', branch: { label: 'גורם חיצוני' } };
  const parked = booking?.parked_status_id;
  if (parked != null) {
    const at = route.stations.findIndex((station) => station.id === senderStage(parked, route.stations));
    if (at >= 0) return { ...route, here: at, mode: 'branch', branch: { label: 'גורם חיצוני' } };
  }
  const before = [...(history ?? [])].reverse().find((entry) => entry.status_id != null && Number(entry.status_id) !== EXTERNAL_PARTY_STATUS);
  const stage = before ? senderStage(before.status_id, route.stations) : Array.isArray(history) ? senderStage(1, route.stations) : 'approver';
  let at = route.stations.findIndex((station) => station.id === stage);
  if (at < 0) at = route.stations.findIndex((station) => station.id === 'approver');
  return { ...route, here: Math.max(0, at), mode: 'branch', branch: { label: 'גורם חיצוני' } };
}

export function withCancellationRequest(statusId, route, parkedStatusId = null) {
  if (!isCancellationRequest(statusId)) return route;
  const stage = senderStage(parkedStatusId ?? 1, route.stations);
  return { ...route, here: Math.max(0, route.stations.findIndex((station) => station.id === stage)), mode: 'branch', branch: { label: 'אישור ביטול' } };
}

export function bookingRoute(booking, catalog, history) {
  if (Array.isArray(booking.progress) && booking.progress.length) {
    const named = booking.progress.map((row) => ({ ...row, label: (row.status_id != null && routeStatusLabel(row.status_id, booking.booking_type_id, catalog)) || row.label }));
    const stopped = booking.stage === 'closed' && !isFinishedStatus(booking.status_id) ? booking.status_label ?? 'נסגרה' : null;
    return progressRoute(named, stopped);
  }
  const stations = routeFor(booking, catalog, history);
  const route = withThirdParty(booking.status_id, { stations, ...routePosition(booking, stations) });
  return withCancellationRequest(booking.status_id, withExternalParty(booking.status_id, route, history, booking), booking.parked_status_id);
}

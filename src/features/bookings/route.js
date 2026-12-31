import { isCancellationRequest, isHoldStatus, stationOf } from '@/lib/booking-workflow';
import { STAGE_SHORT } from '@/lib/labels';
import { hasOwnRoute, routeStatusLabel, routeSteps } from '@/lib/routeTypes';
import { topicHandlerName } from '@/lib/topicTypes';

const CONTROL_OFFICER_STATUSES = [14, 17, 18];
const BARBER_STATUS = 11;
const FINISHED_STATUSES = [5, 11, 105];
const STOPPED_AFTER_THE_DECISION = [4, 7];

const RECEIVED = { id: 'received', label: 'התקבלה' };
const REALIZATION = { id: 'realization', label: 'מימוש' };
const CLOSED = { id: 'closed', label: 'סגירה' };

export const WAITS_FOR = {
  8: STAGE_SHORT.supplier_files,
  9: STAGE_SHORT.supplier_approval,
  10: STAGE_SHORT.supplier_number,
  19: STAGE_SHORT.external_party,
  20: 'אישור ביטול',
};

export const isFinishedStatus = (statusId) => FINISHED_STATUSES.includes(Number(statusId));

function routeStations(steps) {
  const received = { id: 'received', label: 'הוגשה' };
  if (!steps.length) return [received, CLOSED];
  return [received, ...steps.slice(0, -1).map((step) => ({ id: step.stage ?? step.key, label: step.label })), { id: 'closed', label: steps[steps.length - 1].label }];
}

export function routeFor(booking, catalog) {
  if (hasOwnRoute(booking.booking_type_id, catalog)) return routeStations(routeSteps(booking.booking_type_id, catalog));
  const handler = topicHandlerName(booking.booking_type_id);
  if (handler) return [RECEIVED, { id: 'handler', label: handler }, REALIZATION, CLOSED];

  const reachable = catalog?.booking_type_statuses?.[String(booking.booking_type_id)] ?? [];
  if (booking.stage === 'barber' || reachable.includes(BARBER_STATUS)) return [RECEIVED, { id: 'barber', label: 'ספר' }, CLOSED];

  const hasControlOfficer = booking.stage === 'control_officer' || reachable.some((id) => CONTROL_OFFICER_STATUSES.includes(id));

  return [
    RECEIVED,
    ...(hasControlOfficer ? [{ id: 'control_officer', label: STAGE_SHORT.control_officer }] : []),
    { id: 'approver', label: STAGE_SHORT.approver },
    REALIZATION,
    CLOSED,
  ];
}

function waitOf(booking) {
  const waits = isHoldStatus(booking.status_id, booking.booking_type_id) || isCancellationRequest(booking.status_id);
  return waits ? WAITS_FOR[Number(booking.status_id)] : null;
}

export function routePosition(booking, stations) {
  if (booking.stage === 'closed') return { here: stations.length - 1, mode: isFinishedStatus(booking.status_id) ? 'finished' : 'stopped' };

  const station = isCancellationRequest(booking.status_id) ? stationOf(booking.parked_status_id ?? 1, booking.booking_type_id) : booking.stage;
  const at = stations.findIndex(({ id }) => id === station);
  const here = at >= 0 ? at : stations.findIndex(({ id }) => id === 'handler' || id === 'approver');
  return { here: Math.max(0, here), mode: waitOf(booking) ? 'hold' : 'here' };
}

function withSkipped(stations, booking) {
  const passed = booking.passed_stations ?? (STOPPED_AFTER_THE_DECISION.includes(Number(booking.status_id)) ? ['control_officer', 'approver'] : []);
  return stations.map((station, index) => {
    const known = index === 0 || index === stations.length - 1 || passed.includes(station.id === 'handler' ? 'approver' : station.id);
    return known ? station : { ...station, skipped: true };
  });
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

export function bookingRoute(booking, catalog) {
  if (Array.isArray(booking.progress) && booking.progress.length) {
    const named = booking.progress.map((row) => ({ ...row, label: (row.status_id != null && routeStatusLabel(row.status_id, booking.booking_type_id, catalog)) || row.label }));
    const stopped = booking.stage === 'closed' && !isFinishedStatus(booking.status_id) ? booking.status_label ?? 'נסגרה' : null;
    return progressRoute(named, stopped);
  }
  const stations = routeFor(booking, catalog);
  const { here, mode } = routePosition(booking, stations);
  return { stations: mode === 'stopped' ? withSkipped(stations, booking) : stations, here, mode, waitsFor: waitOf(booking) };
}

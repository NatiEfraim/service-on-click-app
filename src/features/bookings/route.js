import { isHoldStatus, isThirdPartyStatus } from '@/lib/booking-workflow';
import { hasOwnRoute, routeStatusLabel, routeSteps } from '@/lib/routeTypes';
import { topicHandlerName } from '@/lib/topicTypes';

/** Statuses of the control-officer step (14 handling, 17 approved, 18 rejected) and of the barber (11 approved). */
const CONTROL_OFFICER_STATUSES = [14, 17, 18];
const BARBER_STATUS = 11;
/** Closing statuses that end the route well: completed, approved by the barber, the clearance granted (105). */
const FINISHED_STATUSES = [5, 11, 105];

/** Whether a closing status ends the route well (completed, approved by the barber, the clearance granted). */
export const isFinishedStatus = (statusId) => FINISHED_STATUSES.includes(Number(statusId));

/**
 * The stations of a type with a route of its own (lib/routeTypes): the submission, every step but the last, and the
 * last step (the successful end) as the closing station. Each station is named as the stage its step stands for (the
 * service desk's first step, the sent request, is a stage of its own after the submission), so routePosition finds it.
 */
export function routeStations(steps) {
  const received = { id: 'received', label: 'הוגשה' };
  if (!steps.length) return [received, { id: 'closed', label: 'סגירה' }];
  return [received, ...steps.slice(0, -1).map((step) => ({ id: step.stage ?? step.key, label: step.label })), { id: 'closed', label: steps[steps.length - 1].label }];
}

/** Stations a booking travels through; barber and control-officer steps are derived from catalog and history. */
export function routeFor(booking, catalog, history) {
  // a type with a route of its own: its steps (from the catalog, else the known ones)
  if (hasOwnRoute(booking.booking_type_id, catalog)) return routeStations(routeSteps(booking.booking_type_id, catalog));
  // ביטחון מידע / תקשוב: no approval route - one handler decides, then the request is carried out and closed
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
  // a barber booking has one step: received, the barber answers, closed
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


/** Where the booking is on the route: at a station, on hold, stopped, or finished. */
export function routePosition(booking, stations) {
  let here = stations.findIndex((station) => station.id === booking.stage);
  let mode = 'here';

  if (booking.stage.startsWith('supplier')) {
    // Waiting for a supplier or files: the decision stays with the domain commander.
    here = stations.findIndex((station) => station.id === 'approver');
    mode = 'hold';
  }
  // the topics' one handler holds every open stage but the realization (the API still names them by the approval route)
  const handlerAt = stations.findIndex((station) => station.id === 'handler');
  if (handlerAt >= 0 && booking.stage !== 'closed' && booking.stage !== 'realization') here = handlerAt;
  if (isHoldStatus(booking.status_id)) mode = 'hold';
  if (booking.stage === ('closed')) {
    here = stations.length - 1;
    mode = FINISHED_STATUSES.includes(booking.status_id) ? 'finished' : 'stopped';
  }
  return { here: Math.max(0, here), mode };
}

/**
 * A route type's route as the server's `progress[]` tells it (both details): the stations with the time each was
 * reached (`at`), where the request is and how - `here` on its way, `finished` once the last step is done, `stopped` on
 * a refusal, which then takes the closing station's place after the steps that were reached. The first station is the
 * submission (its own row on the server), so a route whose first step is the sent request (the service desk) still has
 * every station id once. `stopped` names a closing the progress bar does not know (the desk's "closed without doing",
 * the requester's cancellation): the route then ends there, stopped, after the steps that were reached.
 */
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

/**
 * Station ids are the route's keys, but a route may name a step as its first or last station (an ICT step keyed
 * `received`, besides the submission): a repeated id gets a suffix, so every station keeps its own identity on screen.
 */
function uniqueIds(stations) {
  const seen = new Map();
  return stations.map((station) => {
    const count = seen.get(station.id) ?? 0;
    seen.set(station.id, count + 1);
    return count ? { ...station, id: `${station.id}~${count}` } : station;
  });
}

/** The station a request waits at while a third party has it (RouteViz animates it in). */
export const THIRD_PARTY = 'third_party';

/**
 * While a third party (the external supplier, statuses 9 / 10) has the request, the route widens: a station of its own
 * right after the one that sent it out (the control officer, the handler, the commander - the server keeps that owning
 * stage), and the request waits there, on hold. Any other route comes back as it was.
 */
export function withThirdParty(statusId, route) {
  if (!isThirdPartyStatus(statusId) || route.mode !== 'hold') return route;
  const at = route.here + 1;
  const stations = [...route.stations.slice(0, at), { id: THIRD_PARTY, label: 'גורם צד שלישי' }, ...route.stations.slice(at)];
  return { ...route, stations, here: at, mode: 'hold' };
}

/** The external party's wait (status 19): the server gives it a stage of its own; the route branches off to it instead. */
export const EXTERNAL_PARTY_STATUS = 19;

/** The station that sent a request out, by the status it had just before (the same reading as the requester's stageOf). */
function senderStage(statusId, stations) {
  const id = Number(statusId);
  const hasControlOfficer = stations.some((station) => station.id === 'control_officer');
  // 1 received and 14 in the control officer's hands: the control officer's turn (where there is one), else the מש"ק's
  if (id === 1 || id === 14) return hasControlOfficer ? 'control_officer' : 'vice_approver';
  // 17 / 18 the control officer answered: the מש"ק תחום's turn
  if (id === 17 || id === 18) return 'vice_approver';
  if (id === 3) return 'realization';
  return 'approver';
}

/**
 * While an external party has the request (19), the route splits: the main line stays at the station that sent it out
 * (from the history: the status before 19; with none, the commander, whose decision it waits for) and a branch leaves it
 * to the external party, where the request waits (`mode: 'branch'`, `branch`). Any other route comes back as it was.
 */
export function withExternalParty(statusId, route, history, booking = null) {
  if (Number(statusId) !== EXTERNAL_PARTY_STATUS) return route;
  // the move to 19 made by the request's מש"ק תחום: the split is after their station, whatever stage it was taken from
  // (they may also act in the control officer's turn, and a request opened in the app logs nothing before it)
  const moved = [...(history ?? [])].reverse().find((entry) => Number(entry.status_id) === EXTERNAL_PARTY_STATUS);
  const handler = booking?.vice_approver?.full_name;
  const byHandler = Boolean(handler && moved?.actor_name && moved.actor_name.trim() === handler.trim());
  const handlerAt = route.stations.findIndex((station) => station.id === 'vice_approver');
  if (byHandler && handlerAt >= 0) return { ...route, here: handlerAt, mode: 'branch', branch: { label: 'גורם חיצוני' } };
  // else the server's own answer: the status the request was parked from (parked_status_id) - the station whose turn it was
  const parked = booking?.parked_status_id;
  if (parked != null) {
    const at = route.stations.findIndex((station) => station.id === senderStage(parked, route.stations));
    if (at >= 0) return { ...route, here: at, mode: 'branch', branch: { label: 'גורם חיצוני' } };
  }
  const before = [...(history ?? [])].reverse().find((entry) => entry.status_id != null && Number(entry.status_id) !== EXTERNAL_PARTY_STATUS);
  // a loaded history with nothing before 19 (a request opened in the app logs no submission): it left from where it
  // started, the first handling station (status 1); with no history at all (lists), the commander, whose decision it waits for
  const stage = before ? senderStage(before.status_id, route.stations) : Array.isArray(history) ? senderStage(1, route.stations) : 'approver';
  let at = route.stations.findIndex((station) => station.id === stage);
  if (at < 0) at = route.stations.findIndex((station) => station.id === 'approver');
  return { ...route, here: Math.max(0, at), mode: 'branch', branch: { label: 'גורם חיצוני' } };
}

/**
 * The route and the booking's place on it: from the server's progress bar when it has one (route types), its steps
 * named as the type's route names them (lib/routeTypes), else from its stage.
 */
export function bookingRoute(booking, catalog, history) {
  if (Array.isArray(booking.progress) && booking.progress.length) {
    const named = booking.progress.map((row) => ({ ...row, label: (row.status_id != null && routeStatusLabel(row.status_id, booking.booking_type_id, catalog)) || row.label }));
    const stopped = booking.stage === 'closed' && !isFinishedStatus(booking.status_id) ? booking.status_label ?? 'נסגרה' : null;
    return progressRoute(named, stopped);
  }
  const stations = routeFor(booking, catalog, history);
  return withExternalParty(booking.status_id, withThirdParty(booking.status_id, { stations, ...routePosition(booking, stations) }), history, booking);
}

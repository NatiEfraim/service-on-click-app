import { describe, expect, it } from 'vitest';

import { bookingRoute, isFinishedStatus, progressRoute, routeFor, routePosition, withExternalParty } from './route';

const catalog = {
  booking_type_statuses: {
    '1': [1, 3, 4, 5, 6, 7, 15, 16],
    '5': [1, 6, 11, 12, 13],
  },
};

const ids = (stations) => stations.map((s) => s.id);
const entry = (statusId) => ({ action_type_id: null, action_label: null, status_id: statusId, status_label: '', actor_name: null, actor_id: null, source: 'external', occurred_at: '', correlation_id: null });

describe('routeFor', () => {
  it('is received - vice approver - approver - realization - closed for an ordinary type', () => {
    expect(ids(routeFor({ booking_type_id: 1, stage: 'approver' }, catalog))).toEqual(['received', 'vice_approver', 'approver', 'realization', 'closed']);
  });

  it('gives a barber booking its one step: received - barber - closed', () => {
    expect(ids(routeFor({ booking_type_id: 5, stage: 'barber' }, catalog))).toEqual(['received', 'barber', 'closed']);
  });

  it('finishes a barber booking approved by the barber, stops a rejected one', () => {
    const stations = routeFor({ booking_type_id: 5, stage: 'closed' }, catalog);
    expect(routePosition({ stage: 'closed', status_id: 11 }, stations)).toEqual({ here: 2, mode: 'finished' });
    expect(routePosition({ stage: 'closed', status_id: 12 }, stations)).toEqual({ here: 2, mode: 'stopped' });
  });

  it('adds the control-officer station only when a booking is, or has been, in it', () => {
    expect(ids(routeFor({ booking_type_id: 1, stage: 'control_officer' }, catalog))).toContain('control_officer');
    expect(ids(routeFor({ booking_type_id: 1, stage: 'vice_approver' }, catalog, [entry(1), entry(17)]))).toContain('control_officer');
    expect(ids(routeFor({ booking_type_id: 1, stage: 'vice_approver' }, catalog, [entry(1), entry(15)]))).not.toContain('control_officer');
  });

  it('copes with a missing catalog', () => {
    expect(ids(routeFor({ booking_type_id: 1, stage: 'approver' }, undefined))).toEqual(['received', 'vice_approver', 'approver', 'realization', 'closed']);
  });
});

describe('routePosition', () => {
  const stations = routeFor({ booking_type_id: 1, stage: 'approver' }, catalog);

  it('marks the current station', () => {
    expect(routePosition({ stage: 'vice_approver', status_id: 1 }, stations)).toEqual({ here: 1, mode: 'here' });
    expect(routePosition({ stage: 'realization', status_id: 3 }, stations)).toEqual({ here: 3, mode: 'here' });
  });

  it('puts a supplier wait on hold at the approver (the decision stays with the domain commander)', () => {
    expect(routePosition({ stage: 'supplier_approval', status_id: 9 }, stations)).toEqual({ here: 2, mode: 'hold' });
  });

  it('ends at the last station: finished when completed, stopped otherwise', () => {
    expect(routePosition({ stage: 'closed', status_id: 5 }, stations)).toEqual({ here: 4, mode: 'finished' });
    expect(routePosition({ stage: 'closed', status_id: 4 }, stations)).toEqual({ here: 4, mode: 'stopped' });
  });
});

describe('parked holds from the updated API', () => {
  it.each([8, 9, 10])('keeps status %s at the control officer and marks it as on hold', (status_id) => {
    const booking = { booking_type_id: 8, stage: 'control_officer', status_id };
    const stations = routeFor(booking, catalog);
    expect(routePosition(booking, stations)).toEqual({ here: ids(stations).indexOf('control_officer'), mode: 'hold' });
  });
  it.each(['vice_approver', 'approver'])('preserves the server supplied %s stage while waiting', (stage) => {
    const stations = routeFor({ booking_type_id: 1, stage }, catalog);
    expect(routePosition({ stage, status_id: 10 }, stations)).toEqual({ here: ids(stations).indexOf(stage), mode: 'hold' });
  });
  it('keeps the control officer in routes after takeover when the catalog includes that stage', () => {
    const stations = routeFor({ booking_type_id: 8, stage: 'vice_approver' }, { booking_type_statuses: { 8: [1, 17, 18, 15, 16] } });
    expect(ids(stations)).toContain('control_officer');
  });
});

describe('a type with a route of its own (the clearance grant)', () => {
  const routes = {
    statuses: [{ id: 101, name: 'interview_assignment' }, { id: 102, name: 'interview_scheduled' }, { id: 103, name: 'interviewed' }, { id: 104, name: 'awaiting_clearance' }, { id: 105, name: 'clearance_granted' }],
    routes: { 14: { success_status_id: 105, steps: [{ status_id: 101, label: 'הקצאה לתחקיר' }, { status_id: 102, label: 'נקבע מול המועמד' }, { status_id: 103, label: 'תוחקר' }, { status_id: 104, label: 'ממתין לקבלת הכשר' }, { status_id: 105, label: 'קיבל הכשר ביטחוני' }] } },
  };

  it('draws the submission, its steps and its successful end as the closing station, from the catalog or without one', () => {
    const fromCatalog = routeFor({ booking_type_id: 14, stage: 'interview_scheduled' }, routes);
    expect(ids(fromCatalog)).toEqual(['received', 'interview_assignment', 'interview_scheduled', 'interviewed', 'awaiting_clearance', 'closed']);
    expect(fromCatalog.at(-1).label).toBe('קיבל הכשר ביטחוני');
    expect(ids(routeFor({ booking_type_id: 14, stage: 'interview_scheduled' }))).toEqual(ids(fromCatalog));
  });

  it('places the request at its stage, finished at 105 and stopped at a refusal', () => {
    const stations = routeFor({ booking_type_id: 14, stage: 'interviewed' }, routes);
    expect(routePosition({ stage: 'interviewed', status_id: 103 }, stations)).toEqual({ here: 3, mode: 'here' });
    expect(routePosition({ stage: 'closed', status_id: 105 }, stations)).toEqual({ here: 5, mode: 'finished' });
    expect(routePosition({ stage: 'closed', status_id: 4 }, stations)).toEqual({ here: 5, mode: 'stopped' });
  });
});

describe('progressRoute (the server\'s progress bar)', () => {
  const steps = (current) => [
    { key: 'submitted', label: 'הוגשה', state: 'done', at: '2026-11-18T09:12:00+00:00' },
    { key: 'interview_assignment', status_id: 101, label: 'הקצאה לתחקיר', state: current > 101 ? 'done' : 'current', at: '2026-11-18T09:12:00+00:00' },
    { key: 'interview_scheduled', status_id: 102, label: 'נקבע מול המועמד', state: current === 102 ? 'current' : current > 102 ? 'done' : 'upcoming', at: current >= 102 ? '2026-11-18T10:00:00+00:00' : null },
    { key: 'interviewed', status_id: 103, label: 'תוחקר', state: current === 103 ? 'current' : current > 103 ? 'done' : 'upcoming', at: null },
    { key: 'awaiting_clearance', status_id: 104, label: 'ממתין לקבלת הכשר', state: current === 104 ? 'current' : current > 104 ? 'done' : 'upcoming', at: null },
    { key: 'clearance_granted', status_id: 105, label: 'קיבל הכשר ביטחוני', state: current === 105 ? 'done' : 'upcoming', at: null },
  ];

  it('marks the current step and keeps the time each passed step was reached', () => {
    const route = progressRoute(steps(102));
    expect(ids(route.stations)).toEqual(['submitted', 'interview_assignment', 'interview_scheduled', 'interviewed', 'awaiting_clearance', 'closed']);
    expect(route.here).toBe(2);
    expect(route.mode).toBe('here');
    expect(route.stations[1].at).toBe('2026-11-18T09:12:00+00:00');
    expect(route.stations[3].at).toBeNull();
  });

  it('is finished once the last step is done', () => {
    expect(progressRoute(steps(105))).toMatchObject({ here: 5, mode: 'finished' });
  });

  it('ends a refused request at the refusal, after the steps it reached', () => {
    const refused = [...steps(102).map((row) => ({ ...row, state: row.state === 'current' ? 'done' : row.state })), { key: 'rejected', status_id: 4, label: 'נדחה', state: 'rejected', at: '2026-11-19T08:00:00+00:00' }];
    const route = progressRoute(refused);
    expect(ids(route.stations)).toEqual(['submitted', 'interview_assignment', 'interview_scheduled', 'closed']);
    expect(route.stations.at(-1).label).toBe('נדחה');
    expect(route).toMatchObject({ here: 3, mode: 'stopped' });
  });

  it('copes with nothing', () => {
    expect(progressRoute(null)).toEqual({ stations: [], here: 0, mode: 'here' });
  });
});

describe('a request with a third party (the external supplier)', () => {
  const route = (booking) => bookingRoute(booking, catalog);

  it('widens the route with the third party station right after the commander, and waits there', () => {
    for (const status of [9, 10]) {
      const { stations, here, mode } = route({ booking_type_id: 1, stage: 'approver', status_id: status });
      expect(ids(stations)).toEqual(['received', 'vice_approver', 'approver', 'third_party', 'realization', 'closed']);
      expect(stations[here].id).toBe('third_party');
      expect(stations[here].label).toBe('גורם צד שלישי');
      expect(mode).toBe('hold');
    }
  });

  it('opens it after the station that sent it out: the control officer when the request is still there', () => {
    const { stations, here } = route({ booking_type_id: 8, stage: 'control_officer', status_id: 9 });
    expect(stations[here - 1].id).toBe('control_officer');
    expect(stations[here].id).toBe('third_party');
  });

  it('leaves the files from the requester (8) at the owning station, with no third party station', () => {
    const { stations, here, mode } = route({ booking_type_id: 1, stage: 'approver', status_id: 8 });
    expect(ids(stations)).not.toContain('third_party');
    expect(stations[here].id).toBe('approver');
    expect(mode).toBe('hold');
  });

  it('draws no third party station for a request that has none', () => {
    expect(ids(route({ booking_type_id: 1, stage: 'approver', status_id: 15 }).stations)).not.toContain('third_party');
  });
});

describe('a request with an external party (status 19): the route splits', () => {
  const route = (booking, history) => bookingRoute(booking, catalog, history);
  const entry = (status_id) => ({ status_id });

  it('branches from the station that sent it out (the status before 19 in the history)', () => {
    const fromVice = route({ booking_type_id: 1, stage: 'external_party', status_id: 19 }, [entry(1), entry(19)]);
    expect(fromVice.mode).toBe('branch');
    expect(fromVice.branch).toEqual({ label: 'גורם חיצוני' });
    expect(fromVice.stations[fromVice.here].id).toBe('vice_approver');

    const fromCommander = route({ booking_type_id: 1, stage: 'external_party', status_id: 19 }, [entry(1), entry(15), entry(19)]);
    expect(fromCommander.stations[fromCommander.here].id).toBe('approver');
  });

  it('branches from the control officer when the request was still there', () => {
    const r = bookingRoute({ booking_type_id: 8, stage: 'external_party', status_id: 19 }, { booking_type_statuses: { 8: [1, 14, 17, 18, 15, 16, 3, 4, 5, 19] } }, [entry(1), entry(19)]);
    expect(r.stations[r.here].id).toBe('control_officer');
  });

  it('never jumps back to the start: with no history it branches from the commander, whose decision it waits for', () => {
    const r = route({ booking_type_id: 1, stage: 'external_party', status_id: 19 });
    expect(r.here).toBeGreaterThan(0);
    expect(r.stations[r.here].id).toBe('approver');
  });

  it('leaves every other route as it was', () => {
    expect(route({ booking_type_id: 1, stage: 'approver', status_id: 15 }).branch).toBeUndefined();
  });
});

describe('progressRoute station ids', () => {
  it('gives a step keyed like the submission an id of its own', () => {
    const { stations } = progressRoute([{ key: 'submitted', label: 'הוגשה', state: 'done' }, { key: 'received', label: 'התקבלה', state: 'current' }, { key: 'done', label: 'טופלה', state: 'pending' }]);
    expect(new Set(stations.map((station) => station.id)).size).toBe(stations.length);
  });
});

describe('withExternalParty with no status before 19 in the history', () => {
  const stations = [{ id: 'received' }, { id: 'vice_approver' }, { id: 'approver' }, { id: 'realization' }, { id: 'closed' }];
  it('splits after the מש"ק תחום when the loaded history starts at 19 (opened in the app)', () => {
    expect(withExternalParty(19, { stations, here: 2, mode: 'here' }, [{ status_id: 19 }]).here).toBe(1);
  });
  it('splits after the commander when there is no history (lists)', () => {
    expect(withExternalParty(19, { stations, here: 2, mode: 'here' }).here).toBe(2);
  });
});

describe('withExternalParty sent by the מש"ק תחום', () => {
  const stations = [{ id: 'received' }, { id: 'control_officer' }, { id: 'vice_approver' }, { id: 'approver' }, { id: 'realization' }, { id: 'closed' }];
  it('splits after the מש"ק תחום even from the control officer turn', () => {
    const history = [{ status_id: 1 }, { status_id: 19, actor_name: 'שרית גבאי' }];
    expect(withExternalParty(19, { stations, here: 1, mode: 'here' }, history, { vice_approver: { full_name: 'שרית גבאי' } }).here).toBe(2);
    expect(withExternalParty(19, { stations, here: 1, mode: 'here' }, history, { vice_approver: { full_name: 'אחר' } }).here).toBe(1);
  });
});

describe('withExternalParty with the server parked status', () => {
  const stations = [{ id: 'received' }, { id: 'control_officer' }, { id: 'vice_approver' }, { id: 'approver' }, { id: 'realization' }, { id: 'closed' }];
  it('splits after the station the request was parked from, over any guess', () => {
    expect(withExternalParty(19, { stations, here: 1, mode: 'here' }, [], { parked_status_id: 17 }).here).toBe(2);
    expect(withExternalParty(19, { stations, here: 1, mode: 'here' }, [], { parked_status_id: 1 }).here).toBe(1);
  });
});

describe('withExternalParty: the מש"ק תחום sends from the control officer turn', () => {
  const stations = [{ id: 'received' }, { id: 'control_officer' }, { id: 'vice_approver' }, { id: 'approver' }, { id: 'realization' }, { id: 'closed' }];
  it('splits after the מש"ק תחום even when the server parked it at 1, and after רמ"ד for 14 by someone else', () => {
    const history = [{ status_id: 19, actor_name: 'שרית' }];
    expect(withExternalParty(19, { stations, here: 1, mode: 'here' }, history, { parked_status_id: 1, vice_approver: { full_name: 'שרית' } }).here).toBe(2);
    expect(withExternalParty(19, { stations, here: 1, mode: 'here' }, [], { parked_status_id: 14 }).here).toBe(1);
  });
});

describe('מזון מחוץ ליחידה (10) after the control officer switch', () => {
  const foodCatalog = { booking_type_statuses: { 10: [1, 14, 17, 18, 15, 16, 19, 3, 4] } };
  const stageOf = { 1: 'control_officer', 17: 'vice_approver', 15: 'approver' };
  const at = (status, parked) => bookingRoute({ booking_type_id: 10, status_id: status, stage: stageOf[status === 19 ? parked : status], parked_status_id: parked }, foodCatalog);
  it('has the רמ"ד station and waits for the external party at the station the request was parked from', () => {
    expect(at(1).stations.map((station) => station.id)).toEqual(['received', 'control_officer', 'vice_approver', 'approver', 'realization', 'closed']);
    const branch = { label: 'גורם חיצוני' };
    expect(at(19, 1)).toMatchObject({ here: 1, mode: 'hold', branch });
    expect(at(19, 17)).toMatchObject({ here: 2, mode: 'hold', branch });
    expect(at(19, 15)).toMatchObject({ here: 3, mode: 'hold', branch });
  });
  it('stands at the stage the server gives, also when the מש"ק תחום sent it out in the control officer turn', () => {
    const booking = { booking_type_id: 8, status_id: 19, stage: 'control_officer', parked_status_id: 1, vice_approver: { full_name: 'שרית' } };
    const { stations, here, mode } = bookingRoute(booking, { booking_type_statuses: { 8: [1, 14, 17, 18, 15, 16, 8, 9, 10, 19, 3, 4] } }, [{ status_id: 1 }, { status_id: 19, actor_name: 'שרית' }]);
    expect([stations[here].id, mode]).toEqual(['control_officer', 'hold']);
  });
  it('leaves the other types at the external party itself', () => {
    const other = bookingRoute({ booking_type_id: 11, status_id: 19, stage: 'external_party', parked_status_id: 1 }, { booking_type_statuses: { 11: [1, 15, 16, 19, 3, 4] } });
    expect([other.stations[other.here].id, other.mode]).toEqual(['vice_approver', 'branch']);
  });
});

describe('a request to cancel (20)', () => {
  const foodCatalog = { booking_type_statuses: { 10: [1, 14, 17, 18, 15, 16, 19, 20, 3, 4, 6], 11: [1, 15, 16, 19, 20, 3, 4, 6] } };
  const at = (type, parked) => {
    const { stations, here, mode, branch } = bookingRoute({ booking_type_id: type, status_id: 20, stage: 'approver', parked_status_id: parked }, foodCatalog);
    return [stations[here].id, mode, branch.label];
  };
  it('stands at the station the booking left, where a refusal returns it, with the approval of the cancellation beside it', () => {
    const beside = ['branch', 'אישור ביטול'];
    expect([1, 17, 15, 16, 3].map((parked) => at(10, parked))).toEqual([['control_officer', ...beside], ['vice_approver', ...beside], ['approver', ...beside], ['approver', ...beside], ['realization', ...beside]]);
    expect(at(11, 1)).toEqual(['vice_approver', ...beside]);
  });
  it('stands at the first station while where it was is not known, as the API returns it there', () => {
    expect([at(10, null)[0], at(11, undefined)[0]]).toEqual(['control_officer', 'vice_approver']);
  });
});

describe('the service desk (תקשוב, 20-25)', () => {
  const desk = {
    statuses: [{ id: 1, name: 'received' }, { id: 5, name: 'completed' }, { id: 151, name: 'in_service_desk' }],
    routes: { 20: { key: 'ict_service_desk', initial_status_id: 1, success_status_id: 5, status_ids: [1, 151, 5, 7, 6], steps: [{ status_id: 1, label: 'ההזמנה נשלחה' }, { status_id: 151, label: 'בטיפול המוקד' }, { status_id: 5, label: 'סיום טיפול' }] } },
  };

  it('draws the submission, the queue, the handling and the closing, every station once, from the catalog or without one', () => {
    const fromCatalog = routeFor({ booking_type_id: 20, stage: 'service_desk_queue' }, desk);
    expect(ids(fromCatalog)).toEqual(['received', 'service_desk_queue', 'service_desk_handling', 'closed']);
    expect(fromCatalog.map((station) => station.label)).toEqual(['הוגשה', 'ההזמנה נשלחה', 'בטיפול המוקד', 'סיום טיפול']);
    expect(ids(routeFor({ booking_type_id: 20, stage: 'service_desk_queue' }))).toEqual(ids(fromCatalog));
  });

  it('places a request in the queue, in a representative\'s hands, finished when done and stopped when closed without doing', () => {
    const stations = routeFor({ booking_type_id: 20, stage: 'service_desk_queue' }, desk);
    expect(routePosition({ stage: 'service_desk_queue', status_id: 1 }, stations)).toEqual({ here: 1, mode: 'here' });
    expect(routePosition({ stage: 'service_desk_handling', status_id: 151 }, stations)).toEqual({ here: 2, mode: 'here' });
    expect(routePosition({ stage: 'closed', status_id: 5 }, stations)).toEqual({ here: 3, mode: 'finished' });
    expect(routePosition({ stage: 'closed', status_id: 7 }, stations)).toEqual({ here: 3, mode: 'stopped' });
  });

  it('names the server\'s progress bar the desk\'s way, and stops it at a closing the bar does not know', () => {
    const progress = [
      { key: 'submitted', label: 'הוגשה', state: 'done', at: '2026-11-24T08:00:00+00:00' },
      { key: 'received', status_id: 1, label: 'ההזמנה נשלחה', state: 'done', at: '2026-11-24T08:00:00+00:00' },
      { key: 'in_service_desk', status_id: 151, label: 'בטיפול המוקד', state: 'current', at: '2026-11-24T09:00:00+00:00' },
      { key: 'completed', status_id: 5, label: 'סיום טיפול', state: 'upcoming', at: null },
    ];
    const handling = bookingRoute({ booking_type_id: 20, status_id: 151, stage: 'service_desk_handling', progress }, desk);
    expect(ids(handling.stations)).toEqual(['submitted', 'received', 'in_service_desk', 'closed']);
    expect(handling.stations.map((station) => station.label)).toEqual(['הוגשה', 'הקריאה נשלחה', 'בטיפול המוקד', 'סיום טיפול']);
    expect(handling).toMatchObject({ here: 2, mode: 'here' });

    const notDone = progress.map((row) => (row.status_id === 151 ? { ...row, state: 'upcoming', at: null } : row.status_id === 1 ? { ...row, state: 'current' } : row));
    const stopped = bookingRoute({ booking_type_id: 20, status_id: 7, stage: 'closed', status_label: 'נסגרה ללא ביצוע', progress: notDone }, desk);
    expect(ids(stopped.stations)).toEqual(['submitted', 'received', 'closed']);
    expect(stopped.stations.at(-1).label).toBe('נסגרה ללא ביצוע');
    expect(stopped).toMatchObject({ here: 2, mode: 'stopped' });
    expect(isFinishedStatus(5)).toBe(true);
    expect(isFinishedStatus(7)).toBe(false);
  });
});

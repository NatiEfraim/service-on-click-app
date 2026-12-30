import { describe, expect, it } from 'vitest';

import { fullRoute, hasOutsideWaits, openCountOf, stepHref, stepStatusHref, waitingOutside, workflowSteps } from './workflow-steps';
import { WORKFLOW_CATALOG as catalog } from './workflows.fixture';

const figures = {
  booking_type_id: 8,
  opened: 8,
  stations: { control_officer: { 9: 1, 19: 2 }, approver: { 17: 1, 9: 1 }, realization: { 3: 1 }, closed: { 4: 1, 5: 1 } },
};
const byId = (steps) => Object.fromEntries(steps.map((step) => [step.id, step]));
const counts = (step) => Object.fromEntries(step.statuses.map((status) => [status.id, status.count]));

describe('workflowSteps: the cards of one domain, from the opening to the closing', () => {
  it('has a step for every station of the route, in its order', () => {
    const labels = (type) => workflowSteps(type, catalog).map((step) => step.label);
    expect(labels(8)).toEqual(['התקבלה', 'רמ"ד תו"ב', 'מש"ק תחום / מפקד תחום', 'מימוש', 'סגירה']);
    for (const type of [1, 11, 13]) expect(labels(type)).toEqual(['התקבלה', 'מש"ק תחום / מפקד תחום', 'מימוש', 'סגירה']);
    expect(labels(15)).toEqual(['התקבלה', 'קצין ביטחון מידע', 'מימוש', 'סגירה']);
  });

  it('counts the open requests at the station where they stand, the waiting ones too', () => {
    const steps = byId(workflowSteps(8, catalog, figures));
    expect([steps.received.count, steps.control_officer.count, steps.approver.count, steps.realization.count, steps.closed.count]).toEqual([8, 3, 2, 1, 2]);
    expect(counts(steps.control_officer)).toEqual({ 1: 0, 8: 0, 9: 1, 10: 0, 19: 2 });
    expect(steps.control_officer.statuses.filter((status) => status.waits).map((status) => status.id)).toEqual([8, 9, 10, 19]);
    expect(openCountOf(Object.values(steps))).toBe(6);
  });

  it('shows a status of the old route only while a request still holds it', () => {
    const statuses = (stations) => byId(workflowSteps(1, catalog, { opened: 0, stations })).approver.statuses.map((status) => status.id);
    expect(statuses({})).toEqual([1]);
    expect(statuses({ approver: { 1: 1, 15: 2 } })).toEqual([1, 15]);
  });

  it('copes with figures that have not arrived, and with a domain the catalog does not know', () => {
    expect(workflowSteps(8, catalog).every((step) => step.count === 0)).toBe(true);
    expect([workflowSteps(99, catalog), workflowSteps(8, undefined)]).toEqual([[], []]);
  });
});

describe('the links of the cards', () => {
  const steps = byId(workflowSteps(8, catalog, figures));
  const status = (step, id) => step.statuses.find((one) => one.id === id);

  it('opens the requests of a station, and of one status', () => {
    expect(stepHref(steps.approver, 8)).toBe('/requests?view=open&types=8&stage=approver');
    expect(stepStatusHref(steps.approver, status(steps.approver, 17), 8)).toBe('/requests?view=open&types=8&statuses=17');
  });

  it('names the station with a wait, which can stand at two of them', () => {
    expect(stepStatusHref(steps.control_officer, status(steps.control_officer, 9), 8)).toBe('/requests?view=open&types=8&statuses=9&stage=control_officer');
    expect(stepStatusHref(steps.approver, status(steps.approver, 9), 8)).toBe('/requests?view=open&types=8&statuses=9&stage=approver');
  });

  it('is no link where there is nothing to open, nor on the opening and the closing', () => {
    expect([stepHref(steps.received, 8), stepHref(steps.closed, 8), stepStatusHref(steps.control_officer, status(steps.control_officer, 1), 8)]).toEqual([null, null, null]);
  });

  it('opens the requests of a ביטחון מידע domain at its officer', () => {
    const officer = byId(workflowSteps(15, catalog, { opened: 1, stations: { approver: { 1: 2 } } })).approver;
    expect(stepHref(officer, 15)).toBe('/requests?view=open&types=15&stage=topic_handler');
  });
});

describe('the requests that wait for somebody outside', () => {
  it('adds them up over the stations and the domains, by what they wait for', () => {
    expect(waitingOutside({ booking_types: [figures, { booking_type_id: 13, stations: { approver: { 1: 2, 19: 2 } } }] })).toEqual({ total: 6, parts: ['2 אישור ספק', '4 גורם חיצוני'] });
    expect(waitingOutside(undefined)).toEqual({ total: 0, parts: [] });
  });

  it('knows which domains have such a wait', () => {
    expect([1, 5, 8, 10, 11, 13, 15, 20].filter((type) => hasOutsideWaits(type, catalog))).toEqual([8, 10, 11, 13]);
  });
});

describe('fullRoute: the window with the whole route', () => {
  const movesOf = (type, stepId) => byId(fullRoute(type, catalog).steps)[stepId].moves;

  it('says who may do what at each station, and where it leads', () => {
    expect(movesOf(13, 'approver').map((move) => [move.id, move.who, move.to])).toEqual([
      [3, ['מפקד תחום', 'מש"ק תחום'], 'מימוש'],
      [4, ['מפקד תחום', 'מש"ק תחום'], 'סגירה'],
      ['waits', ['מפקד תחום', 'מש"ק תחום'], null],
    ]);
    expect(movesOf(13, 'realization').map((move) => [move.id, move.to])).toEqual([[5, 'סגירה'], [7, 'סגירה']]);
  });

  it('gives the רמ"ד תו"ב two answers that pass the request on, and lets the two others answer before', () => {
    const moves = movesOf(8, 'control_officer');
    expect(moves.filter((move) => [17, 18].includes(move.id)).map((move) => [move.who, move.to])).toEqual([[['רמ"ד תו"ב'], 'מש"ק תחום / מפקד תחום'], [['רמ"ד תו"ב'], 'מש"ק תחום / מפקד תחום']]);
    expect(moves.filter((move) => [3, 4].includes(move.id)).map((move) => move.to)).toEqual(['מימוש', 'סגירה']);
  });

  it('writes the waits of a station in one line: they lead nowhere', () => {
    expect(movesOf(8, 'approver').at(-1)).toMatchObject({ id: 'waits', label: 'המתנה: קבצים מהלקוח, אישור ספק, מספר ספק, גורם חיצוני', to: null });
  });

  it('names once the commander who may do everything, and how the requester cancels', () => {
    expect([fullRoute(8, catalog).commander, fullRoute(20, catalog).commander]).toEqual(['מפקד מחנה', 'מפקד תקשוב']);
    expect([8, 10, 14].map((type) => fullRoute(type, catalog).requesterCancel)).toEqual(['free', 'approval', null]);
    expect([1, 13].map((type) => fullRoute(type, catalog).hasWaits)).toEqual([false, true]);
  });
});

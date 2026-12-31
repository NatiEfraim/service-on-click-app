import { describe, expect, it } from 'vitest';

import { STAGE_ORDER } from '@/lib/labels';
import { CHART_STAGE_ORDER, chartStageCounts, chartStageLabel, handlerStagesOf, openStagesOf, workflowColumns } from './constants';
import { WORKFLOW_CATALOG as catalog } from './workflows.fixture';

describe('workflowColumns', () => {
  it.each([[15, 'קצין ביטחון מידע'], [16, 'קצין ביטחון מידע']])('names the decision of type %i by its handler', (type, handler) => {
    const stages = chartStageCounts(type, { approver: 23, realization: 4 });
    expect(stages).toEqual({ topic_handler: 23, realization: 4 });
    expect(workflowColumns(type, catalog, stages, CHART_STAGE_ORDER)).toEqual(['topic_handler', 'realization']);
    expect(chartStageLabel('topic_handler', type)).toBe(handler);
  });

  it('gives the barber only its own stage', () => {
    expect(workflowColumns(5, catalog, { barber: 23 }, STAGE_ORDER)).toEqual(['barber']);
  });

  it('gives an ordinary domain one decision and the realization', () => {
    for (const type of [1, 11, 13]) expect(workflowColumns(type, catalog, {}, STAGE_ORDER)).toEqual(['approver', 'realization']);
  });

  it('gives הובלות and מזון מחוץ ליחידה the רמ"ד תו"ב too, and no column for a wait: it stays at its stage', () => {
    for (const type of [8, 10]) expect(workflowColumns(type, catalog, {}, STAGE_ORDER)).toEqual(['control_officer', 'approver', 'realization']);
  });

  it('keeps a stage outside the workflow while it still holds bookings', () => {
    expect(workflowColumns(5, catalog, { barber: 2, approver: 1 }, STAGE_ORDER)).toEqual(['approver', 'barber']);
  });
});

describe('handlerStagesOf', () => {
  it.each([
    [['vice_approver_1'], [1], ['approver', 'realization']],
    [['transportation_control_officer_8'], [8], ['control_officer']],
    [['transportation_control_officer_8', 'vice_approver_8'], [8], ['control_officer', 'approver', 'realization']],
    [['barber_5'], [5], ['barber']],
    [['barber_5', 'vice_approver_5'], [5], ['barber']],
    [['barber_5', 'vice_approver_1'], [1, 5], ['approver', 'realization', 'barber']],
    [['barber_5', 'vice_approver_1'], [5], ['barber']],
    [['barber_5', 'transportation_control_officer_8', 'vice_approver_5'], [5, 8], ['control_officer', 'barber']],
  ])('%j looking at %j handles at %j', (permissions, types, stages) => {
    expect(handlerStagesOf(permissions, types)).toEqual(stages);
  });
});

describe('the clearance grant (14): its own steps as stages', () => {
  it('gives its chart every step of the route, counts untouched, plus any other stage still holding bookings', () => {
    expect(chartStageCounts(14, { interview_scheduled: 2, awaiting_clearance: 1 })).toEqual({ interview_scheduled: 2, awaiting_clearance: 1 });
    expect(workflowColumns(14, catalog, { interview_scheduled: 2 }, CHART_STAGE_ORDER)).toEqual(['interview_assignment', 'interview_scheduled', 'interviewed', 'awaiting_clearance']);
    expect(workflowColumns(14, catalog, { approver: 1 }, CHART_STAGE_ORDER)).toEqual(['approver', 'interview_assignment', 'interview_scheduled', 'interviewed', 'awaiting_clearance']);
    expect(chartStageLabel('interviewed', 14)).toBe('תוחקר');
  });

  it('has its own steps as its open stages, and none of the approval route', () => {
    expect(openStagesOf(14, catalog)).toEqual(['interview_assignment', 'interview_scheduled', 'interviewed', 'awaiting_clearance']);
    expect(openStagesOf(1, catalog)).toEqual(['approver', 'realization']);
    expect(openStagesOf(15, catalog)).toEqual(['topic_handler', 'realization']);
  });
});

describe('the service desk (20-25): its queue and handling as stages', () => {
  it('gives its chart its two stages, counts untouched, plus any other stage still holding bookings', () => {
    expect(chartStageCounts(20, { service_desk_queue: 3, service_desk_handling: 1 })).toEqual({ service_desk_queue: 3, service_desk_handling: 1 });
    expect(workflowColumns(20, catalog, { service_desk_queue: 3 }, CHART_STAGE_ORDER)).toEqual(['service_desk_queue', 'service_desk_handling']);
    expect(workflowColumns(20, catalog, { approver: 1 }, CHART_STAGE_ORDER)).toEqual(['approver', 'service_desk_queue', 'service_desk_handling']);
    expect(chartStageLabel('service_desk_handling', 20)).toBe('בטיפול נציג מוקד');
  });

  it('has its two stages as its open stages: its sent request (1) waits for no decision of the camp', () => {
    expect(openStagesOf(20, catalog)).toEqual(['service_desk_queue', 'service_desk_handling']);
    expect([openStagesOf(99, catalog), openStagesOf(1, undefined)]).toEqual([[], []]);
  });
});

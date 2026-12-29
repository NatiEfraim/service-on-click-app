import { describe, expect, it } from 'vitest';
import { activeDepartments, missingStep, STEP_REASON, STEP_TAG, stepAction, unitSteps } from './unitReadiness';

const unit = (changes = {}) => ({ id: 5, name: 'כנף צפון', is_exported: true, departments: [{ id: 1, name: 'לוגיסטיקה', is_active: true }], ...changes });

describe('missingStep', () => {
  it('names the first thing a unit still needs before people can join it', () => {
    expect(missingStep(null)).toBe('listed');
    expect(missingStep(null, '87')).toBe('created');
    expect(missingStep(unit({ departments: [], is_exported: false }))).toBe('departments');
    expect(missingStep(unit({ departments: [{ id: 1, is_active: false }] }))).toBe('departments');
    expect(missingStep(unit({ departments: undefined }))).toBe('departments');
    expect(missingStep(unit({ is_exported: false }))).toBe('sent');
    expect(missingStep(unit())).toBeNull();
  });
});

describe('unitSteps', () => {
  const done = (steps) => steps.map((step) => [step.id, step.done]);

  it('shows the steps in order, each done or not', () => {
    expect(done(unitSteps(null, '87'))).toEqual([['created', false], ['departments', false], ['sent', false]]);
    expect(done(unitSteps(unit({ departments: [] })))).toEqual([['created', true], ['departments', false], ['sent', true]]);
    expect(done(unitSteps(unit({ is_exported: false })))).toEqual([['created', true], ['departments', true], ['sent', false]]);
  });

  it('adds the pull of the units only for a unit that is not on the list yet', () => {
    expect(done(unitSteps(null))[0]).toEqual(['listed', false]);
    expect(unitSteps(unit()).some((step) => step.id === 'listed')).toBe(false);
  });
});

describe('what the super admin is told', () => {
  it('has a reason and a button for every step', () => {
    for (const { id } of unitSteps(null)) {
      expect(STEP_REASON[id], id).toBeTruthy();
      expect(stepAction(id, { unitId: 5, vaticanId: '87' })?.label, id).toBeTruthy();
    }
    expect(stepAction(null)).toBeNull();
  });

  it('leads to the place where the step is done', () => {
    expect(stepAction('listed').href).toBe('/manage/vatican-sync');
    expect(stepAction('created', { vaticanId: '8 7' }).href).toBe('/manage/org?newUnit=8%207');
    expect(stepAction('departments', { unitId: 5 }).href).toBe('/manage/org?unit=5');
    expect(stepAction('sent').href).toBe('/manage/hatch');
  });

  it('marks a closed unit in a list', () => {
    expect(STEP_TAG).toEqual({ created: 'לא במערכת', departments: 'ללא מחלקה', sent: 'ממתינה לשליחה' });
  });
});

describe('activeDepartments', () => {
  it('leaves out the switched-off ones', () => {
    expect(activeDepartments(unit({ departments: [{ id: 1, is_active: true }, { id: 2, is_active: false }] })).map(({ id }) => id)).toEqual([1]);
    expect(activeDepartments(null)).toEqual([]);
  });
});

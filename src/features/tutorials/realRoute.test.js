import { describe, expect, it } from 'vitest';
import { realRoute } from './reconcile';
import { TUTORIALS } from './tutorials';
import { tutorialUuid } from './fixtures';

describe('realRoute', () => {
  it('strips a dummy booking id and keeps the rest', () => {
    expect(realRoute(`/requests?view=open&booking=${tutorialUuid(1)}`)).toBe('/requests?view=open');
    expect(realRoute(`/reports?booking=${tutorialUuid(1).toUpperCase()}`)).toBe('/reports');
  });
  it('leaves real routes alone', () => {
    const real = '/requests?view=open&booking=12345678-1234-4234-8234-123456789012';
    expect(realRoute(real)).toBe(real);
    expect(realRoute('/')).toBe('/');
  });
});

describe('welcome tour', () => {
  it('never changes route or opens a booking', () => {
    const welcome = TUTORIALS.find((t) => t.id === 'welcome');
    const me = { user: { uuid: 'u' }, permissions: [], capabilities: {}, is_super_admin: false, is_admin: false, is_handler_only: false };
    for (const step of welcome.steps(me)) {
      expect(step.route).toBeUndefined();
      expect(step.click).toBeFalsy();
    }
  });
});

import { describe, expect, it } from 'vitest';
import { peopleColWidths } from './people';

describe('peopleColWidths', () => {
  it('fixes every column but roles, which takes the rest', () => {
    expect(peopleColWidths(['user', 'affiliation', 'roles', 'actions'])).toEqual(['26%', '20%', undefined, '190px']);
  });
  it('follows the shown columns', () => {
    expect(peopleColWidths(['user', 'roles', 'actions'])).toEqual(['26%', undefined, '190px']);
  });
});

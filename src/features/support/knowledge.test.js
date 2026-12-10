import { describe, it, expect } from 'vitest';
import { supportKnowledge } from './knowledge';

describe('support access scoping', () => {
  const profiles = [
    { name: 'requester', me: undefined, options: { requester: true }, create: true, resolve: false, hatch: false },
    { name: 'handler', me: { is_handler_only: true, capabilities: {} }, resolve: false, hatch: false },
    { name: 'commander', me: { capabilities: { 'sync.operate': true } }, resolve: true, hatch: false },
    { name: 'super admin', me: { is_super_admin: true, capabilities: { 'sync.operate': true } }, resolve: true, hatch: true },
  ];
  for (const profile of profiles) it(profile.name + ' has only relevant answers across all entry points', () => {
    const knowledge = supportKnowledge(profile.me, profile.options);
    expect(Boolean(knowledge.questionById('new-request'))).toBe(Boolean(profile.create));
    expect(Boolean(knowledge.questionById('conflict'))).toBe(profile.resolve);
    expect(Boolean(knowledge.questionById('import-channel'))).toBe(profile.hatch);
    expect(knowledge.search('hatch באקט b2r').some((q) => q.topic === 'import')).toBe(profile.hatch);
    expect(knowledge.topics.some((t) => t.id === 'import')).toBe(profile.hatch);
    for (const question of knowledge.questions) for (const id of question.related ?? []) expect(knowledge.questionById(id)).toBeDefined();
  });
  it('defaults to no content without an authenticated audience', () => {
    expect(supportKnowledge().questions).toEqual([]);
    expect(supportKnowledge().search('הרשאות')).toEqual([]);
  });
  it('explains card authentication without suggesting a different account', () => {
    const answer = supportKnowledge(undefined, { requester: true }).questionById('wrong-unit');
    expect(answer.steps.join(' ')).toContain('כרטיס');
    expect(answer.steps.join(' ')).not.toContain('התחברתם עם החשבון');
  });
});

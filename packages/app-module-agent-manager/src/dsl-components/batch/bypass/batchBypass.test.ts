import { describe, expect, it } from 'vitest';
import type { BatchGrantResult, CliGrantDto, RuleCategoryDto } from '#dsl-components/shared.js';
import { commonCategories, notSharedCategories, grantBlockText, grantConfirmLine, grantedBySession, grantProblemText, grantResultsText, grantSummaryText, groupGrantProblems, groupGrants, mergeGrantResults, retryGroups, retryableGrants, revokeConfirmLine, revokeSummaryText, splitGrantResults, type GrantEntry } from './batchBypass.js';

const rule = (name: string, over: Partial<RuleCategoryDto> = {}): RuleCategoryDto => ({ name, decision: 'deny', source: 'default', bypassable: true, hardcoded: false, ...over });
const result = (sessionId: string, status: BatchGrantResult['status'], code = '', category = 'rm'): BatchGrantResult => ({ sessionId, name: sessionId, category, status, code, text: '' });
const grant = (id: string, category: string): CliGrantDto => ({ id, category, mode: 'once', sessionId: 's', expiresAt: 0, remainingMs: 0, remainingText: '1 min', usesLeft: 1, reason: '', origin: 'ui' });
const entry = (sessionId: string, name: string, id: string, category: string): GrantEntry => ({ sessionId, name, grant: grant(id, category) });

describe('notSharedCategories', () => {
  it('names the categories a bypass can lift in some folder but not in every one (what the common list leaves out), none when the folders agree', () => {
    const first = [rule('rm'), rule('git-push')];
    const second = [rule('rm'), rule('kill'), rule('ssh-config', { bypassable: false })];
    expect(notSharedCategories([first, second])).toEqual(['git-push', 'kill']);
    expect(notSharedCategories([first, first])).toEqual([]);
    expect(notSharedCategories([first])).toEqual([]);
    expect(notSharedCategories([])).toEqual([]);
  });
});

describe('commonCategories', () => {
  it('keeps the categories that a bypass can lift in EVERY folder, in the order of the first', () => {
    const first = [rule('rm'), rule('git-push'), rule('ssh-config', { bypassable: false })];
    const second = [rule('git-push'), rule('rm'), rule('ssh-config', { bypassable: true })];
    const third = [rule('rm', { bypassable: false }), rule('git-push')];
    expect(commonCategories([first, second]).map((item) => item.name)).toEqual(['rm', 'git-push']);
    expect(commonCategories([first, second, third]).map((item) => item.name)).toEqual(['git-push']);
  });
  it('is empty with no list, never every category', () => {
    expect(commonCategories([])).toEqual([]);
  });
});

describe('the grant sentences', () => {
  it('the confirm line names the category, the duration and the number of sessions', () => {
    expect(grantConfirmLine(['rm'], 'once', 3)).toBe('Allow rm once in 3 sessions');
    expect(grantConfirmLine(['rm', 'kill'], 'once', 3)).toBe('Allow rm, kill once in 3 sessions');
    expect(grantConfirmLine(['git-push'], '30m', 1)).toBe('Allow git-push for 30 min in 1 session');
  });
  it('says why the button is off, in order of importance', () => {
    const rm = ['rm'];
    expect(grantBlockText({ count: 0, categories: rm, reasonProblem: '', loading: false })).toMatch(/Select/);
    expect(grantBlockText({ count: 21, categories: rm, reasonProblem: '', loading: false })).toMatch(/at most 20.*untick 1/);
    expect(grantBlockText({ count: 2, categories: rm, reasonProblem: '', loading: true })).toMatch(/Reading the categories/);
    expect(grantBlockText({ count: 2, categories: [], reasonProblem: '', loading: false })).toMatch(/category/);
    expect(grantBlockText({ count: 2, categories: [], reasonProblem: '', loading: false, choices: 3 })).toBe('Choose at least one category to bypass.');
    expect(grantBlockText({ count: 2, categories: rm, reasonProblem: 'Say why', loading: false })).toBe('Say why');
    expect(grantBlockText({ count: 2, categories: rm, reasonProblem: '', loading: false })).toBe('');
  });
  it('the button is off above 6 categories, and above 60 bypasses (sessions x categories), with the numbers and what to do', () => {
    const six = ['a', 'b', 'c', 'd', 'e', 'f'];
    expect(grantBlockText({ count: 10, categories: six, reasonProblem: '', loading: false })).toBe('');
    expect(grantBlockText({ count: 2, categories: [...six, 'g'], reasonProblem: '', loading: false })).toBe('At most 6 categories per request: remove 1.');
    expect(grantBlockText({ count: 11, categories: six, reasonProblem: '', loading: false })).toBe('A batch grants at most 60 bypasses (sessions x categories), now 11 x 6 = 66: untick sessions or remove categories.');
    expect(grantBlockText({ count: 20, categories: ['a', 'b', 'c'], reasonProblem: '', loading: false })).toBe('');
    expect(grantBlockText({ count: 20, categories: ['a', 'b', 'c', 'd'], reasonProblem: '', loading: false })).toMatch(/20 x 4 = 80/);
  });
  it('summarizes the results by status', () => {
    expect(grantSummaryText([result('a', 'granted'), result('b', 'granted'), result('c', 'refused'), result('d', 'not-attempted')])).toBe('2 bypasses granted, 1 refused, 1 not attempted');
    expect(grantSummaryText([result('a', 'refused'), result('b', 'granted')])).toBe('1 bypass granted, 1 refused');
  });
  it('retries the not-attempted pairs and the ones that failed on the PIN, never a granted pair, a refusal or another failure', () => {
    const results = [result('a', 'granted'), result('b', 'not-attempted', 'pin-expired'), result('c', 'failed', 'pin-expired'), result('d', 'failed', 'plugin-error'), result('e', 'refused', 'not-bypassable')];
    expect(retryableGrants(results).map((item) => item.sessionId)).toEqual(['b', 'c']);
  });
  it('a retry is one request per category: a request is sessions x categories, so one request for two categories could grant a granted pair again', () => {
    const results = [
      result('a', 'granted', '', 'rm'),
      result('a', 'not-attempted', 'pin-expired', 'kill'),
      result('b', 'not-attempted', 'pin-expired', 'rm'),
      result('b', 'not-attempted', 'pin-expired', 'kill'),
    ];
    expect(retryGroups(results)).toEqual([
      { category: 'kill', sessionIds: ['a', 'b'] },
      { category: 'rm', sessionIds: ['b'] },
    ]);
    expect(retryGroups([result('a', 'granted')])).toEqual([]);
  });
  it('the results of a retry replace the same pair only (the session id is compared in lower case), the others stay', () => {
    const before = [result('A', 'granted', '', 'rm'), result('A', 'not-attempted', 'pin-expired', 'kill'), result('b', 'granted', '', 'kill')];
    const after = mergeGrantResults(before, [result('a', 'granted', '', 'kill')]);
    expect(after.map((item) => [item.sessionId, item.category, item.status])).toEqual([['A', 'rm', 'granted'], ['a', 'kill', 'granted'], ['b', 'kill', 'granted']]);
  });
  it('lists the granted categories by session and puts the category in the copied text', () => {
    const results = [result('a', 'granted', '', 'rm'), result('b', 'refused', 'not-bypassable', 'rm'), result('a', 'granted', '', 'kill')];
    expect(grantedBySession(results)).toEqual([{ sessionId: 'a', name: 'a', categories: ['rm', 'kill'] }]);
    expect(grantResultsText(results).split('\n')).toEqual(['a (a) rm, kill: granted', 'b (b) rm: refused']);
  });
});

describe('the revoke list', () => {
  const entries = [entry('s1', 'one', 'aaaaaaa1', 'rm'), entry('s2', 'two', 'aaaaaaa2', 'git-push'), entry('s3', 'three', 'aaaaaaa3', 'rm')];
  it('groups the grants by category, the most numerous first, then by name', () => {
    expect(groupGrants(entries).map((group) => [group.category, group.entries.length])).toEqual([
      ['rm', 2],
      ['git-push', 1],
    ]);
  });
  it('the confirm line counts the bypasses, the categories and the sessions', () => {
    expect(revokeConfirmLine(entries)).toBe('Remove 3 bypasses (rm 2, git-push 1) from 3 sessions');
    expect(revokeConfirmLine([entries[0] as GrantEntry])).toBe('Remove 1 bypass (rm 1) from 1 session');
  });
  it('summarizes the revoke results', () => {
    expect(revokeSummaryText([{ sessionId: 'a', name: 'a', grantId: 'x', category: 'rm', status: 'revoked', code: '', text: '' }, { sessionId: 'b', name: 'b', grantId: 'y', category: '', status: 'failed', code: 'plugin-error', text: '' }])).toBe('1 revoked, 1 failed');
  });
});

describe('the grant results view model', () => {
  const full = (sessionId: string, status: BatchGrantResult['status'], text: string): BatchGrantResult => ({ sessionId, name: sessionId, category: 'rm', status, code: '', text });

  it('puts what went wrong first (failed, refused, not attempted), keeps the granted ones apart in their order', () => {
    const split = splitGrantResults([result('a', 'granted'), result('b', 'not-attempted'), result('c', 'refused'), result('d', 'granted'), result('e', 'failed')]);
    expect(split.problems.map((item) => item.sessionId)).toEqual(['e', 'c', 'b']);
    expect(split.granted.map((item) => item.sessionId)).toEqual(['a', 'd']);
  });

  it('a problem says its status once, then the reason', () => {
    expect(grantProblemText(full('a', 'refused', "'rm' cannot be bypassed"))).toBe("Refused: 'rm' cannot be bypassed");
    expect(grantProblemText(full('a', 'not-attempted', 'Not attempted: the PIN expired.'))).toBe('Not attempted: the PIN expired.');
    expect(grantProblemText(full('a', 'failed', ''))).toBe('Failed');
  });

  describe('the problems grouped for display (a request may carry several categories)', () => {
    const refusedFor = (sessionId: string, category: string): BatchGrantResult => ({ sessionId, name: sessionId, category, status: 'refused', code: 'not-bypassable', text: `The rules do not let a bypass lift ${category} for this session. Change the rules.` });
    const down = (sessionId: string, category: string): BatchGrantResult => ({ sessionId, name: sessionId, category, status: 'failed', code: 'plugin-failed', text: 'The plugin did not answer.' });

    it('one session refused for 3 categories with the same reason: ONE line, the categories listed once, the reason once', () => {
      const lines = groupGrantProblems(['kill', 'rm', 'git-commit-push'].map((category) => refusedFor('gamma', category)));
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatchObject({ names: ['gamma'], categories: ['kill', 'rm', 'git-commit-push'], text: 'Refused: The rules do not let a bypass lift this category for this session. Change the rules.' });
    });

    it('a single category keeps the server words, its own name included', () => {
      expect(groupGrantProblems([refusedFor('gamma', 'kill')])[0]?.text).toBe('Refused: The rules do not let a bypass lift kill for this session. Change the rules.');
    });

    it('sessions with the same outcome, reason and categories share a line; another outcome or another category set does not', () => {
      const results = [refusedFor('g1', 'kill'), refusedFor('g1', 'rm'), refusedFor('g2', 'kill'), refusedFor('g2', 'rm'), refusedFor('g3', 'rm'), down('d', 'kill'), down('d', 'rm')];
      const lines = groupGrantProblems(results);
      expect(lines.map((line) => [line.status, line.names, line.categories])).toEqual([
        ['failed', ['d'], ['kill', 'rm']],
        ['refused', ['g1', 'g2'], ['kill', 'rm']],
        ['refused', ['g3'], ['rm']],
      ]);
    });

    it('different reasons of one session stay on their own lines; the retry still sees every pair', () => {
      const mixed = [refusedFor('a', 'kill'), { ...down('a', 'rm'), status: 'not-attempted' as const, code: 'pin-expired' }];
      expect(groupGrantProblems(mixed)).toHaveLength(2);
      expect(retryGroups(mixed)).toEqual([{ category: 'rm', sessionIds: ['a'] }]);
    });

    it('the copied text has one line per group and says the reason once', () => {
      const copied = grantResultsText([...['kill', 'rm', 'git-commit-push'].map((category) => refusedFor('gamma', category)), result('a', 'granted', '', 'rm'), result('a', 'granted', '', 'kill')]);
      expect(copied.split('\n')).toEqual(['a (a) rm, kill: granted', 'gamma (gamma) kill, rm, git-commit-push: refused. The rules do not let a bypass lift this category for this session. Change the rules.']);
    });
  });
});

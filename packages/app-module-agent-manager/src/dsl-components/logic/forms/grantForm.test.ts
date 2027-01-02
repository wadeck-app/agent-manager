import { describe, expect, it } from 'vitest';
import type { BatchGrantResult, RuleCategoryDto } from '#dsl-components/shared.js';
import { addableCategories, categoryCovers, grantProblemLines, grantWarnings, categoryOptions, sortCategories, confirmLine, decisionWords, MAX_CATEGORIES, stillOffered, toggleCategory, MODE_CHOICES, modeWords, rationaleOf, rationaleProblem, sourceWords, DEFAULT_RATIONALE } from './grantForm.js';

const rule = (name: string, over: Partial<RuleCategoryDto> = {}): RuleCategoryDto => ({ name, decision: 'deny', source: 'default', bypassable: true, hardcoded: false, ...over });

describe('the Add bypass form', () => {
  it('offers the four modes of the plugin, once first', () => {
    expect(MODE_CHOICES.map((choice) => choice.value)).toEqual(['once', '10m', '30m', '4h']);
    expect(modeWords('once')).toBe('once');
    expect(modeWords('10m')).toBe('10 min');
    expect(modeWords('30m')).toBe('30 min');
    expect(modeWords('4h')).toBe('4 h');
  });

  it('lists only the bypassable categories, in the order of the plugin', () => {
    const rules = [rule('rm'), rule('ssh-config', { bypassable: false, hardcoded: true, source: 'hardcoded' }), rule('git-push', { decision: 'ask', source: 'config' })];
    expect(addableCategories(rules).map((item) => item.name)).toEqual(['rm', 'git-push']);
  });

  it('sorts the categories alphabetically, ignoring case, numbers by value, without touching the input', () => {
    const input = [rule('rm'), rule('Git-push'), rule('kill'), rule('a10'), rule('a9'), rule('git-add')];
    const before = input.map((item) => item.name);
    expect(sortCategories(input).map((item) => item.name)).toEqual(['a9', 'a10', 'git-add', 'Git-push', 'kill', 'rm']);
    expect(input.map((item) => item.name)).toEqual(before);
    expect(sortCategories([])).toEqual([]);
  });

  it('the select options carry the current decision and the source, in words', () => {
    const options = categoryOptions([rule('rm'), rule('git-push', { decision: 'ask', source: 'config' }), rule('x', { decision: 'allow' })]);
    expect(options).toEqual([
      { value: 'rm', label: 'rm: denied (default)' },
      { value: 'git-push', label: 'git-push: asks (config)' },
      { value: 'x', label: 'x: allowed (default)' },
    ]);
    expect(decisionWords('deny')).toBe('denied');
    expect(sourceWords('hardcoded')).toBe('hardcoded');
  });

  it('a rationale is optional, one line of plain text, at most 300 characters; the problem is said in words, empty when fine', () => {
    expect(rationaleProblem('')).toBe('');
    expect(rationaleProblem('   ')).toBe('');
    expect(rationaleOf('   ')).toBe(DEFAULT_RATIONALE);
    expect(rationaleOf(' because ')).toBe('because');
    expect(rationaleProblem('clean the build folder')).toBe('');
    expect(rationaleProblem('x'.repeat(300))).toBe('');
    expect(rationaleProblem('x'.repeat(301))).toBe('The reason has 301 characters, the limit is 300.');
    expect(rationaleProblem('one\ntwo')).toMatch(/one line/);
    expect(rationaleProblem('a\u0007b')).toMatch(/control character/);
  });

  it('the confirm line names EVERY category, the duration, the session and the folder', () => {
    expect(confirmLine(['rm'], '10m', 'shop-owner', '/w/shop')).toBe('Allow rm for 10 min in shop-owner (/w/shop)');
    expect(confirmLine(['rm'], 'once', 'shop-owner', '/w/shop')).toBe('Allow rm once in shop-owner (/w/shop)');
    expect(confirmLine(['rm', 'kill'], 'once', 'shop-owner', '/w/shop')).toBe('Allow rm, kill once in shop-owner (/w/shop)');
    expect(confirmLine(['rm', 'kill', 'git-commit-push'], '4h', '', '/w/shop')).toBe('Allow rm, kill, git-commit-push for 4 h in this session (/w/shop)');
  });

  it('toggles a category in the selection: added at the end, removed when present, nothing added beyond the cap (the input is not touched)', () => {
    const start = ['rm'];
    expect(toggleCategory(start, 'kill')).toEqual(['rm', 'kill']);
    expect(start).toEqual(['rm']);
    expect(toggleCategory(['rm', 'kill'], 'rm')).toEqual(['kill']);
    const full = Array.from({ length: MAX_CATEGORIES }, (_, index) => `c${index}`);
    expect(toggleCategory(full, 'extra')).toEqual(full);
    // A chosen one can still be removed when the selection is full.
    expect(toggleCategory(full, 'c0')).toHaveLength(MAX_CATEGORIES - 1);
    expect(MAX_CATEGORIES).toBe(6);
  });

  it('keeps of a selection only what the plugin still offers, in the order chosen', () => {
    expect(stillOffered(['kill', 'rm', 'gone'], [{ name: 'rm' }, { name: 'kill' }])).toEqual(['kill', 'rm']);
    expect(stillOffered(['rm'], [])).toEqual([]);
  });

  it('tells what went wrong per category (one line each, the granted ones left out) and keeps the audit warning of a granted one', () => {
    const base = { sessionId: 's', name: 'n', code: '' };
    const results = [
      { ...base, category: 'rm', status: 'granted' as const, text: 'Granted rm (once)' },
      { ...base, category: 'kill', status: 'refused' as const, code: 'not-bypassable', text: "'kill' cannot be bypassed: it is hardcoded in the plugin. No bypass can lift it." },
      { ...base, category: 'git-push', status: 'granted' as const, text: 'Granted git-push (once). The audit line could not be written to /a: EACCES.' },
    ];
    expect(grantProblemLines(results)).toEqual(["kill: 'kill' cannot be bypassed: it is hardcoded in the plugin. No bypass can lift it."]);
    expect(grantWarnings(results)).toEqual(['The audit line could not be written to /a: EACCES.']);
    expect(grantProblemLines([results[0] as (typeof results)[0]])).toEqual([]);
  });

  it('says what a quick category covers, and nothing for a name it knows nothing about', () => {
    expect(categoryCovers('git-commit-push')).toMatch(/git commit and git push/);
    expect(categoryCovers('rm')).toMatch(/delete files/i);
    expect(categoryCovers('kill')).toMatch(/end processes/i);
    expect(categoryCovers('zip')).toBe('');
  });
});

describe('grantProblemLines groups the categories refused for the same reason', () => {
  const refused = (category: string): BatchGrantResult => ({ sessionId: 's', name: 's', category, status: 'refused', code: 'not-bypassable', text: `'${category}' cannot be bypassed here. Change the rules.` });
  it('says the reason once for three categories, and keeps a different reason on its own line', () => {
    const lines = grantProblemLines([refused('kill'), refused('rm'), { ...refused('git-push'), text: 'The plugin did not answer.' }, refused('git-commit-push')]);
    expect(lines).toEqual(['kill, rm, git-commit-push: This category cannot be bypassed here. Change the rules.', 'git-push: The plugin did not answer.']);
  });
});

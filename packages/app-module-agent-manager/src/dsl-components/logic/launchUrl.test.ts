import type { UrlParamService } from '@wadeck-app/dsl-ui';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LAUNCH_PREFS } from './launchForm.js';
import { closeLaunchUrl, launchUrlOpen, launchUrlParams, readLaunchUrl, syncLaunchUrl } from './launchUrl.js';

/** An address kept in a map, with the semantics of the host service (set writes the key, `remove` deletes others in the same update). */
function fakeService(initial: Record<string, string> = {}): UrlParamService & { map: Map<string, string> } {
  const map = new Map(Object.entries(initial));
  return {
    map,
    get: (key) => map.get(key) ?? null,
    set: (key, value, opts) => {
      map.set(key, value);
      (opts?.remove ?? []).forEach((removed) => map.delete(removed));
    },
  };
}
const read = (params: Record<string, string>, base = DEFAULT_LAUNCH_PREFS) => readLaunchUrl((key) => params[key] ?? null, base);

describe('readLaunchUrl', () => {
  it('an address without parameters leaves the remembered choices and says nothing', () => {
    const saved = { hostKind: 'hc' as const, model: 'haiku', permissionMode: 'plan' };
    expect(read({ new: '1' }, saved)).toEqual({ prefs: saved, cwd: '', name: '', problems: [] });
  });

  it('valid parameters win over the remembered choices; an empty model and perm mean "Claude Code decides"', () => {
    const saved = { hostKind: 'hc' as const, model: 'haiku', permissionMode: 'plan' };
    const url = read({ new: '1', host: 'web', model: '', perm: 'acceptEdits', folder: '/work/shop', name: 'fix' }, saved);
    expect(url).toEqual({ prefs: { hostKind: 'stream-json', model: '', permissionMode: 'acceptEdits' }, cwd: '/work/shop', name: 'fix', problems: [] });
  });

  it('an invalid value is said with what is offered and what is used instead (never replaced in silence)', () => {
    const url = read({ new: 'yes', host: 'cloud', model: 'gpt', perm: 'yolo' });
    expect(url.prefs).toEqual(DEFAULT_LAUNCH_PREFS);
    expect(url.problems).toHaveLength(4);
    expect(url.problems.join('\n')).toContain('host=cloud');
    expect(url.problems.join('\n')).toContain('web, terminal, bg');
    expect(url.problems.join('\n')).toContain('model=gpt');
    expect(url.problems.join('\n')).toContain('perm=yolo');
    expect(url.problems.join('\n')).toContain('new=yes');
  });
});

describe('writing the address', () => {
  it('describes the state with the short names; folder and name only when filled', () => {
    expect(launchUrlParams({ prefs: { hostKind: 'bg', model: 'opus', permissionMode: '' }, cwd: '', name: '' })).toEqual({ new: '1', host: 'bg', model: 'opus', perm: '' });
    expect(launchUrlParams({ prefs: DEFAULT_LAUNCH_PREFS, cwd: '/work/p', name: 'n' })).toEqual({ new: '1', host: 'web', model: '', perm: '', folder: '/work/p', name: 'n' });
  });

  it('syncs without touching the other parameters of the page, removes an emptied folder, and round-trips through readLaunchUrl', () => {
    const service = fakeService({ session: 'abc', mode: 'tree', folder: '/old' });
    const state = { prefs: { hostKind: 'hc' as const, model: 'sonnet', permissionMode: 'plan' }, cwd: '', name: 'x' };
    syncLaunchUrl(service, state);
    expect(Object.fromEntries(service.map)).toEqual({ session: 'abc', mode: 'tree', new: '1', host: 'terminal', model: 'sonnet', perm: 'plan', name: 'x' });
    expect(readLaunchUrl((key) => service.get(key), DEFAULT_LAUNCH_PREFS)).toMatchObject({ prefs: state.prefs, cwd: '', name: 'x', problems: [] });
  });

  it('writes nothing when the address already says it', () => {
    const state = { prefs: DEFAULT_LAUNCH_PREFS, cwd: '/a', name: '' };
    const service = fakeService(launchUrlParams(state));
    let writes = 0;
    const counted = { ...service, set: (...args: Parameters<UrlParamService['set']>) => { writes += 1; service.set(...args); } };
    syncLaunchUrl(counted, state);
    expect(writes).toBe(0);
  });

  it('closing removes the dialog parameters and leaves the page ones; an empty `new` is closed', () => {
    const service = fakeService({ session: 'abc', new: '1', host: 'web', folder: '/a', model: '', perm: '', name: 'n' });
    closeLaunchUrl(service);
    expect(Object.fromEntries(service.map)).toEqual({ session: 'abc', new: '' });
    expect(launchUrlOpen(service.get('new'))).toBe(false);
    expect(launchUrlOpen('1')).toBe(true);
    expect(launchUrlOpen(null)).toBe(false);
  });
});

describe('YOLO in the address (#192)', () => {
  it('a link never pre-selects bypassPermissions: it is said and the base is kept', () => {
    const url = read({ new: '1', perm: 'bypassPermissions' });
    expect(url.prefs.permissionMode).toBe('');
    expect(url.problems).toHaveLength(1);
    expect(url.problems[0]).toContain('perm=bypassPermissions');
    expect(url.problems[0]).toMatch(/choose it in the dialog/);
  });

  it('a model version is accepted from the address', () => {
    expect(read({ new: '1', model: 'claude-sonnet-5-5' }).prefs.model).toBe('claude-sonnet-5-5');
  });
});

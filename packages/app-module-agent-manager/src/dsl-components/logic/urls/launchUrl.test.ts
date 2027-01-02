import type { UrlParamService } from '@wadeck-app/dsl-ui';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LAUNCH_PREFS } from '../forms/launchForm.js';
import { closeLaunchUrl, launchUrlOpen, launchUrlParams, readLaunchUrl, syncLaunchUrl } from './launchUrl.js';

/** An address kept in a map, with the semantics of the host service (set writes the key, `remove` deletes others in the same update). */
function fakeService(initial: Record<string, string> = {}): UrlParamService & { map: Map<string, string> } {
  const map = new Map(Object.entries(initial));
  return {
    map,
    get: (key) => map.get(key) ?? null,
    set: (key, value, opts) => {
      // A null value removes the key (UrlParamService contract).
      if (value === null) {
        map.delete(key);
      } else {
        map.set(key, value);
      }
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
    const url = read({ new: 'yes', host: 'cloud', model: 'not a model!', perm: 'yolo' });
    expect(url.prefs).toEqual(DEFAULT_LAUNCH_PREFS);
    expect(url.problems).toHaveLength(4);
    expect(url.problems.join('\n')).toContain('host=cloud');
    expect(url.problems.join('\n')).toContain('web, terminal, bg');
    expect(url.problems.join('\n')).toContain('model=not a model!');
    expect(url.problems.join('\n')).toContain('perm=yolo');
    expect(url.problems.join('\n')).toContain('new=yes');
  });
});

describe('a model id that only the provider answer can vouch for (#200)', () => {
  it('a plausible id that is not in the static options is KEPT as pending, without a problem (the dialog settles it once /models answers)', () => {
    const url = read({ model: 'us.anthropic.claude-haiku-4-5-20251001-v1:0' });
    expect(url.prefs.model).toBe('us.anthropic.claude-haiku-4-5-20251001-v1:0');
    expect(url.problems).toEqual([]);
  });

  it('an id with a space, a quote, a shell character, a control character or more than 128 characters is not plausible: said and replaced', () => {
    for (const bad of ['a b', "x'y", 'a;rm', '$(x)', 'a\u0001b', 'a'.repeat(129)]) {
      const url = read({ model: bad });
      expect(url.prefs.model).toBe('');
      expect(url.problems).toHaveLength(1);
    }
  });

  it('YOLO stays refused from the address', () => {
    const url = read({ perm: 'bypassPermissions' });
    expect(url.prefs.permissionMode).toBe('');
    expect(url.problems).toHaveLength(1);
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

describe('the tool in the address (#189)', () => {
  it('tool=codex with host=terminal selects it; the model is then free text and perm is a sandbox mode of Codex', () => {
    const url = read({ new: '1', host: 'terminal', tool: 'codex', model: 'gpt-5.1', perm: 'read-only' });
    expect(url).toEqual({ prefs: { hostKind: 'hc', tool: 'codex', model: 'gpt-5.1', permissionMode: 'read-only' }, cwd: '', name: '', problems: [] });
  });

  it('an unknown tool, a tool on another host, a Claude alias for a tool and a full-access sandbox are each said, with what is used instead', () => {
    expect(read({ new: '1', host: 'terminal', tool: 'gemini' }).problems.join('\n')).toMatch(/tool=gemini.*claude, opencode, codex/);
    const web = read({ new: '1', host: 'web', tool: 'codex' });
    expect(web.prefs.tool).toBeUndefined();
    expect(web.problems.join('\n')).toMatch(/tool=codex.*Terminal/);
    const control = read({ new: '1', host: 'terminal', tool: 'opencode', perm: 'plan' });
    expect(control.prefs.permissionMode).toBe('');
    expect(control.problems.join('\n')).toMatch(/perm=plan/);
    expect(read({ new: '1', host: 'terminal', tool: 'codex', perm: 'danger-full-access' }).problems.join('\n')).toMatch(/perm=danger-full-access/);
  });

  it('writes tool only for another tool on the Terminal host, and round-trips', () => {
    const state = { prefs: { hostKind: 'hc' as const, tool: 'opencode' as const, model: 'anthropic/x', permissionMode: '' }, cwd: '/p', name: '' };
    expect(launchUrlParams(state)).toEqual({ new: '1', host: 'terminal', tool: 'opencode', model: 'anthropic/x', perm: '', folder: '/p' });
    expect(launchUrlParams({ prefs: { hostKind: 'hc', model: '', permissionMode: '' }, cwd: '', name: '' })).not.toHaveProperty('tool');
    const service = fakeService({ tool: 'codex' });
    syncLaunchUrl(service, { prefs: DEFAULT_LAUNCH_PREFS, cwd: '', name: '' });
    expect(service.map.has('tool')).toBe(false);
    const written = fakeService();
    syncLaunchUrl(written, state);
    expect(read(Object.fromEntries(written.map)).prefs).toEqual(state.prefs);
  });
});

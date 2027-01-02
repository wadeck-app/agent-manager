import type { UrlParamService } from '@wadeck-app/dsl-ui';
import { describe, expect, it } from 'vitest';
import { closeBypassUrl, openBypassUrl, readBypassUrl, syncBypassUrl } from './bypassUrl.js';

const ID_A = 'aaaaaaaa-1111-4111-8111-111111111111';
const ID_B = 'bbbbbbbb-2222-4222-8222-222222222222';
const ID_C = 'bbbbbbbb-3333-4333-8333-333333333333';
const rows = [{ sessionId: ID_A }, { sessionId: ID_B }, { sessionId: ID_C }];

/** An address kept in a map, with the semantics of the host service. */
function fakeService(initial: Record<string, string> = {}): UrlParamService & { map: Map<string, string>; replaces: (boolean | undefined)[] } {
  const map = new Map(Object.entries(initial));
  const replaces: (boolean | undefined)[] = [];
  return {
    map,
    replaces,
    get: (key) => map.get(key) ?? null,
    set: (key, value, opts) => {
      replaces.push(opts?.replace);
      if (value === null) {
        map.delete(key);
      } else {
        map.set(key, value);
      }
      (opts?.remove ?? []).forEach((removed) => map.delete(removed));
    },
  };
}
const read = (params: Record<string, string>) => readBypassUrl((key) => params[key] ?? null, rows);

describe('readBypassUrl', () => {
  it('is closed without the parameter', () => {
    expect(read({}).open).toBe(false);
    expect(read({ bypass: '' }).open).toBe(false);
  });

  it('resolves the short ids to the rows, in the order of the address, with the categories and the duration', () => {
    const url = read({ bypass: 'aaaaaaaa.bbbbbbbb-2', bcat: 'rm,kill', bdur: '30m' });
    expect(url.open).toBe(true);
    expect(url.rows.map((item) => item.sessionId)).toEqual([ID_A, ID_B]);
    expect(url.categories).toEqual(['rm', 'kill']);
    expect(url.mode).toBe('30m');
    expect(url.problems).toEqual([]);
  });

  it('says a session that does not exist any more, never silently', () => {
    const url = read({ bypass: 'aaaaaaaa.cccccccc' });
    expect(url.rows.map((item) => item.sessionId)).toEqual([ID_A]);
    expect(url.problems).toEqual(['1 session of the link does not exist any more (cccccccc): it is left out.']);
  });

  it('says an ambiguous short id and leaves it out', () => {
    const url = read({ bypass: 'bbbbbbbb' });
    expect(url.rows).toEqual([]);
    expect(url.problems[0]).toMatch(/bbbbbbbb matches 2 sessions/);
  });

  it('says a duration that is not one of the four, and uses once', () => {
    const url = read({ bypass: 'aaaaaaaa', bdur: 'forever' });
    expect(url.mode).toBe('once');
    expect(url.problems[0]).toMatch(/bdur=forever.*once, 10m, 30m, 4h.*once is used/);
  });

  it('a duplicate short id counts once', () => {
    expect(read({ bypass: 'aaaaaaaa.aaaaaaaa' }).rows).toHaveLength(1);
  });
});

describe('writing the address', () => {
  it('open pushes ONE history entry with the shortest ids that are unique among the rows; the categories and the duration are not written yet', () => {
    const service = fakeService({ session: 'x' });
    openBypassUrl(service, [{ sessionId: ID_A }, { sessionId: ID_B }], rows);
    expect(service.map.get('bypass')).toBe('aaaaaaaa.bbbbbbbb-2');
    expect(service.map.get('session')).toBe('x');
    expect(service.replaces).toEqual([false]);
  });

  it('sync writes what differs with replace, and removes bcat when nothing is chosen', () => {
    const service = fakeService({ bypass: 'aaaaaaaa', bcat: 'rm', bdur: 'once' });
    syncBypassUrl(service, { categories: ['rm', 'kill'], mode: '4h' });
    expect(service.map.get('bcat')).toBe('rm,kill');
    expect(service.map.get('bdur')).toBe('4h');
    const writes = service.replaces.length;
    syncBypassUrl(service, { categories: ['rm', 'kill'], mode: '4h' });
    expect(service.replaces).toHaveLength(writes);
    syncBypassUrl(service, { categories: undefined, mode: '4h' });
    expect(service.map.has('bcat')).toBe(false);
  });

  it('close removes every parameter of the dialog and keeps the others', () => {
    const service = fakeService({ bypass: 'aaaaaaaa', bcat: 'rm', bdur: 'once', session: 'x' });
    closeBypassUrl(service);
    expect([...service.map.keys()]).toEqual(['session']);
    expect(service.replaces).toEqual([true]);
  });
});

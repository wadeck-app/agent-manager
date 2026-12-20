import type { SourceEmitter, SourceType } from '@wadeck-app/dsl-renderer';

/** The request function of the test shell: "METHOD /path" or a bare path (GET), optional params and body; resolves with the answer, rejects on a status >= 400. (No longer exported by dsl-renderer at 670.) */
export type Fetcher = (spec: string, params?: Record<string, string>, body?: unknown, signal?: unknown) => Promise<unknown>;

// TEST-ONLY equivalent of `createHttpSourceType` of the app-core shell (frontend-shell/src/sources/httpSourceType.ts). The shell's one is not exported by any SDK package,
// so this keeps its semantics for the keys the pages of this module use: `url` (`{name}` required and encoded, `?name={name?}` dropped when empty), the params no placeholder
// uses appended as a query (empty ones skipped), `poll` (a timer per source), `strictParams`, one `loading` then `data` or `error` per read, a stale answer ignored.
// Left out: `cache` (no page of this module uses it) and the hidden-tab pause. When the shell's builder changes, change this one.

const PLACEHOLDER = /\{([^}]+)\}/g;

/** "5s" or "1m" in milliseconds. */
function durationMs(text: string): number {
  const match = /^(\d+)([sm])$/.exec(text);
  if (match === null) {
    throw new Error(`testHttpSourceType: '${text}' is not a duration (5s, 1m)`);
  }
  return parseInt(match[1]!, 10) * (match[2] === 's' ? 1000 : 60_000);
}

/** The request url of a source, or the names of the required placeholders without a value. */
function buildUrl(template: string, params: Readonly<Record<string, string>>): { ok: true; url: string } | { ok: false; missing: string[] } {
  const present = (key: string): boolean => params[key] !== undefined && params[key] !== '';
  const used = new Set<string>();
  const missing: string[] = [];
  const at = template.replace(PLACEHOLDER, (all) => '_'.repeat(all.length)).indexOf('?');
  const path = at === -1 ? template : template.slice(0, at);
  const query = at === -1 ? undefined : template.slice(at + 1);
  const fill = (text: string): string =>
    text.replace(PLACEHOLDER, (_all, key: string) => {
      used.add(key);
      if (!present(key)) {
        missing.push(key);
        return '';
      }
      return encodeURIComponent(params[key]!);
    });
  let result = fill(path);
  if (query !== undefined) {
    const pairs: string[] = [];
    for (const pair of query.split('&')) {
      const optional = [...pair.matchAll(PLACEHOLDER)].map((match) => match[1]!).filter((key) => key.endsWith('?'));
      if (optional.length === 0) {
        pairs.push(fill(pair));
        continue;
      }
      for (const key of optional) {
        used.add(key.slice(0, -1));
      }
      if (optional.every((key) => present(key.slice(0, -1)))) {
        pairs.push(pair.replace(PLACEHOLDER, (_all, key: string) => encodeURIComponent(params[key.endsWith('?') ? key.slice(0, -1) : key]!)));
      }
    }
    if (pairs.length > 0) {
      result = `${result}?${pairs.join('&')}`;
    }
  }
  if (missing.length > 0) {
    return { ok: false, missing };
  }
  const extra = Object.entries(params)
    .filter(([key, value]) => !used.has(key) && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  if (extra.length > 0) {
    result = `${result}${result.includes('?') ? '&' : '?'}${extra.join('&')}`;
  }
  return { ok: true, url: result };
}

/** The `http` source type over the fetcher of the test (the way the shell registers `{ http: createHttpSourceType(fetcher) }`). */
export function createTestHttpSourceType(fetcher: Fetcher): SourceType {
  const warned = new Set<string>();
  return {
    specKeys: ['url', 'poll', 'cache', 'strictParams', 'pollWhen'],
    validate: () => [],
    typeOf: () => ({ typeExpr: 'unknown' }),
    subscribe(spec: Readonly<Record<string, unknown>>, params: Readonly<Record<string, string>>, emit: SourceEmitter): () => void {
      const template = String(spec['url']);
      const built = buildUrl(template, params);
      if (!built.ok) {
        const keys = built.missing.map((key) => `{${key}}`).join(', ');
        if (spec['strictParams'] === true) {
          emit.error(new Error(`URL placeholder ${keys} has no value in "${template}"`));
        } else if (!warned.has(template)) {
          warned.add(template);
          console.warn(`[test] $type: http source "${template}" not requested: placeholder(s) ${keys} resolved to empty`);
        }
        return () => undefined;
      }
      warned.delete(template);
      const url = built.url;
      let cancelled = false;
      let sequence = 0;
      const load = (): void => {
        const mine = ++sequence;
        emit.loading();
        // `async` so that a fetcher that throws before returning a promise is a failure like any other.
        void (async () => fetcher(url, undefined, undefined, undefined))().then(
          (data) => {
            if (!cancelled && mine === sequence) {
              emit.data(data);
            }
          },
          (error: unknown) => {
            if (!cancelled && mine === sequence) {
              emit.error(error);
            }
          },
        );
      };
      load();
      const timer = typeof spec['poll'] === 'string' ? setInterval(load, durationMs(spec['poll'])) : undefined;
      return () => {
        cancelled = true;
        if (timer !== undefined) {
          clearInterval(timer);
        }
      };
    },
  };
}

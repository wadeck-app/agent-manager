import type { ActionType, ActionTypes } from '@wadeck-app/dsl-renderer';
import type { Fetcher } from '@/dsl-scenarios/testHttpSourceType.js';

// TEST-ONLY equivalent of the `http` (write) and `get` (read) action types of the app-core shell. The shell's builders are not exported by any SDK package, so this keeps their semantics
// for the keys the pages of this module use: `url` ("METHOD /path" for `http`, a bare path for `get`), `{name}` filled from the payload (encoded), `{name?}` only as a query value
// (the whole pair is dropped when empty), `strictParams` (`get`: on by default, `http`: off), `omitUrlParamsFromBody`, and `then` (another handler of the page, run with the answer).
// Left out: the console warning of a lenient empty value. When the shell's types change, change this one.

const PLACEHOLDER = /\{([^}]+)\}/g;

interface Filled {
  url: string;
  used: Set<string>;
}

/** The url of a call: the placeholders filled from the payload, the optional query pairs dropped when empty; a missing required value throws when strict. */
function fillUrl(name: string, template: string, values: Readonly<Record<string, unknown>>, strict: boolean): Filled {
  const used = new Set<string>();
  const text = (key: string): string => {
    const value = values[key];
    return value === undefined || value === null ? '' : String(value);
  };
  const at = template.indexOf('?');
  const path = at === -1 ? template : template.slice(0, at);
  const query = at === -1 ? undefined : template.slice(at + 1);
  const fillRequired = (part: string): string =>
    part.replace(PLACEHOLDER, (_all, key: string) => {
      used.add(key);
      const value = text(key);
      if (value === '' && strict) {
        throw new Error(`[$actions.${name}] URL placeholder {${key}} has no value in "${template}"`);
      }
      return encodeURIComponent(value);
    });
  let url = fillRequired(path);
  if (query !== undefined) {
    const pairs: string[] = [];
    for (const pair of query.split('&')) {
      const optional = [...pair.matchAll(PLACEHOLDER)].map((match) => match[1]!).filter((key) => key.endsWith('?'));
      if (optional.length === 0) {
        pairs.push(fillRequired(pair));
        continue;
      }
      for (const key of optional) {
        used.add(key.slice(0, -1));
      }
      if (optional.every((key) => text(key.slice(0, -1)) !== '')) {
        pairs.push(pair.replace(PLACEHOLDER, (_all, key: string) => encodeURIComponent(text(key.endsWith('?') ? key.slice(0, -1) : key))));
      }
    }
    if (pairs.length > 0) {
      url = `${url}?${pairs.join('&')}`;
    }
  }
  return { url, used };
}

/** What a call offers for the placeholders: the route, then the query string, then the payload (the page runner's order, the payload wins for these pages). */
function valuesOf(call: { routeParams: Readonly<Record<string, string>>; searchParams: URLSearchParams | undefined; row?: Readonly<Record<string, unknown>>; body: Record<string, unknown> | undefined }): Record<string, unknown> {
  return { ...call.routeParams, ...Object.fromEntries(call.searchParams ?? []), ...(call.row ?? {}), ...(call.body ?? {}) };
}

function descriptor(access: 'read' | 'write', specKeys: readonly string[]): Pick<ActionType, 'access' | 'specKeys' | 'validate' | 'typeOf'> {
  return { access, specKeys, validate: () => [], typeOf: () => ({}) };
}

/** The `http` and `get` action types over one fetcher (what ModuleView of the shell registers for a page). */
export function createTestActionTypes(fetcher: Fetcher): ActionTypes {
  const http: ActionType = {
    ...descriptor('write', ['url', 'strictParams', 'omitUrlParamsFromBody', 'then']),
    async execute(spec, call, run) {
      const raw = spec['url'];
      if (typeof raw !== 'string' || raw.trim().split(/\s+/).length < 2) {
        throw new Error(`[$actions.${call.name}] a write needs "METHOD /path" as its url`);
      }
      const [method = '', ...rest] = raw.trim().split(/\s+/);
      const values = valuesOf(call);
      const filled = fillUrl(call.name, rest.join(' '), values, spec['strictParams'] === true);
      const sent = Object.fromEntries(Object.entries(call.body ?? {}).filter(([key]) => spec['omitUrlParamsFromBody'] !== true || !filled.used.has(key)));
      const answer = await fetcher(`${method} ${filled.url}`, undefined, Object.keys(sent).length === 0 ? undefined : sent);
      const next = spec['then'];
      return typeof next === 'string' ? run(next, isPlain(answer) ? answer : {}) : answer;
    },
  };
  const get: ActionType = {
    ...descriptor('read', ['url', 'strictParams', 'then']),
    async execute(spec, call, run) {
      const raw = spec['url'];
      if (typeof raw !== 'string') {
        throw new Error(`[$queries.${call.name}] a read needs a url`);
      }
      const filled = fillUrl(call.name, raw, valuesOf(call), spec['strictParams'] !== false);
      const answer = await fetcher(filled.url);
      const next = spec['then'];
      return typeof next === 'string' ? run(next, isPlain(answer) ? answer : {}) : answer;
    },
  };
  return { http, get };
}

function isPlain(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

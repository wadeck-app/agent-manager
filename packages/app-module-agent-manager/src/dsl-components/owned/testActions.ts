/// <reference types="vite/client" />
import { load } from 'js-yaml';
import sessionsPageYaml from '@/dsl-views/sessions-page.yaml?raw';
import type { PageActions } from '../detail/permissions/GuardrailsFeedContext.js';
import { render as renderWithFeed } from '../detail/permissions/renderWithFeed.js';
import { thrownMessage } from '@/commons/testPageReads.js';
import { EMPTY_FOLDER_ROUTES, stubFetch as stubRoutes, type Call, type FakeAnswer } from './testFetch.js';

type Route = FakeAnswer | ((call: Call) => FakeAnswer | Promise<FakeAnswer>);

const BASE = '/api/modules/agent-manager';

interface ActionSpec {
  url: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function actionsOfPage(): Record<string, ActionSpec> {
  const page = load(sessionsPageYaml) as { $actions?: Record<string, ActionSpec>; $queries?: Record<string, { $type?: string; url?: string }> };
  if (page.$actions === undefined || page.$queries === undefined) {
    throw new Error('sessions-page.yaml has no $actions or no $queries: the test helper of the page actions is stale');
  }
  // A query is `{ $type: get, url: "/path" }`: the page runner treats it as an action with the url of a GET.
  return {
    ...page.$actions,
    ...Object.fromEntries(
      Object.entries(page.$queries).map(([name, query]) => {
        if (query.$type !== 'get' || typeof query.url !== 'string') {
          throw new Error(`sessions-page.yaml $queries.${name} is not a typed read (\`$type: get\` and a url): the test helper of the page actions is stale`);
        }
        return [name, { url: `GET ${query.url}` }];
      }),
    ),
  };
}

/**
 * The runners of EVERY `$actions` and `$queries` of the Agents page (what `$ctx.<name>` is in the real page), built from `sessions-page.yaml` itself: the URL of an action is its template
 * with the `{placeholders}` filled from the payload (encoded, an empty one fails before any request: `strictParams`), and the whole payload is the body, as the page runner
 * sends it (a GET read puts its `{placeholders}` in the query string too: the call has the path without it, as "GET /sessions/s1/log", and its `query`). The call is recorded in `calls` ("POST /groups/g1": the path after the module base), then answered from `routes` as `stubFetch` routes are (the folder routes of a machine with nothing to browse when it routes none): a status of 400 and
 * up rejects with the message of the route (what the shell fetcher throws), anything else resolves with the body. A request no route answers rejects, loudly.
 */
export function pageActionRunners(routes: Record<string, Route>, calls: Call[]): PageActions {
  return Object.fromEntries(
    Object.entries(actionsOfPage()).map(([name, spec]) => {
      const [method = '', template = ''] = spec.url.split(' ');
      const runner = async (payload?: unknown): Promise<unknown> => {
        const fields = isRecord(payload) ? payload : {};
        const path = template.replace(/\{([^}]+)\}/g, (_, key: string) => {
          const value = fields[key];
          if (value === undefined || value === null || value === '') {
            throw new Error(`[$ctx.${name}] URL placeholder {${key}} has no value in "${spec.url}"`);
          }
          return encodeURIComponent(String(value));
        });
        const [pathOnly = '', query = ''] = path.split('?');
        const call: Call = { method, path: pathOnly.replace(BASE, ''), query, body: Object.keys(fields).length === 0 ? undefined : fields, headers: {} };
        calls.push(call);
        const route = routes[`${call.method} ${call.path}`] ?? EMPTY_FOLDER_ROUTES[`${call.method} ${call.path}`];
        if (route === undefined) {
          throw new Error(`unrouted test action ${call.method} ${call.path}`);
        }
        const answer = typeof route === 'function' ? await route(call) : route;
        if ((answer.status ?? 200) >= 400) {
          throw Object.assign(new Error(thrownMessage(answer.body)), { status: answer.status });
        }
        return answer.body;
      };
      return [name, runner];
    }),
  );
}

// The runners of the last `stubFetch` below: what the page hands to the workspace as `$ctx.<name>`.
let latest: PageActions = {};

/**
 * `stubFetch` of the reads AND the page's write runners, answered from the SAME routes: the writes are `$actions` of the page (sent by the shell fetcher), the reads still go through
 * `fetch`. Both record in the same `calls`, as "POST /owned/launch" with the body the action sends (the payload: the placeholders of its URL are in it too).
 */
export function stubFetch(routes: Record<string, Route>): ReturnType<typeof stubRoutes> {
  const stub = stubRoutes(routes);
  latest = pageActionRunners(routes, stub.calls);
  return stub;
}

/** `render` of renderWithFeed with the runners of the last `stubFetch` above as the page's actions (the ones in `options.actions` win). */
export function renderWithActions(ui: Parameters<typeof renderWithFeed>[0], options: NonNullable<Parameters<typeof renderWithFeed>[1]> = {}): ReturnType<typeof renderWithFeed> {
  return renderWithFeed(ui, { ...options, actions: { ...latest, ...options.actions } });
}

/** The runners of the last `stubFetch` above, for a test that renders a whole `Workspace` (it takes them as its `pageActions` prop). */
export const currentActions = (): PageActions => latest;

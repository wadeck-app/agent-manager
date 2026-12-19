/// <reference types="vite/client" />
import { load } from 'js-yaml';
import sessionsPageYaml from '@/dsl-views/sessions-page.yaml?raw';
import type { PageActions } from '../detail/permissions/GuardrailsFeedContext.js';
import type { Call, FakeAnswer } from './testFetch.js';

type Route = FakeAnswer | ((call: Call) => FakeAnswer | Promise<FakeAnswer>);

const BASE = '/api/modules/agent-manager';

interface ActionSpec {
  url: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function actionsOfPage(): Record<string, ActionSpec> {
  const page = load(sessionsPageYaml) as { $actions?: Record<string, ActionSpec> };
  if (page.$actions === undefined) {
    throw new Error('sessions-page.yaml has no $actions: the test helper of the page actions is stale');
  }
  return page.$actions;
}

/** What the shell fetcher throws for a refusal: the top-level `message` of the body, else "message. hint" of the nested error. */
function thrownMessage(body: unknown): string {
  const record = (body ?? {}) as { message?: unknown; hint?: unknown; error?: { message?: unknown; hint?: unknown } };
  if (typeof record.message === 'string') {
    return typeof record.hint === 'string' ? `${record.message.replace(/\.$/, '')}. ${record.hint}` : record.message;
  }
  const { message, hint } = record.error ?? {};
  return typeof message === 'string' ? (typeof hint === 'string' ? `${message.replace(/\.$/, '')}. ${hint}` : message) : 'The server refused the request.';
}

/**
 * The runners of EVERY `$actions` of the Agents page (what `$ctx.<name>` is in the real page), built from `sessions-page.yaml` itself: the URL of an action is its template
 * with the `{placeholders}` filled from the payload (encoded, an empty one fails before any request: `strictParams`), and the whole payload is the body, as the page runner
 * sends it. The call is recorded in `calls` ("POST /groups/g1": the path after the module base), then answered from `routes` as `stubFetch` routes are: a status of 400 and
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
        const call: Call = { method, path: path.replace(BASE, ''), query: '', body: Object.keys(fields).length === 0 ? undefined : fields, headers: {} };
        calls.push(call);
        const route = routes[`${call.method} ${call.path}`];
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

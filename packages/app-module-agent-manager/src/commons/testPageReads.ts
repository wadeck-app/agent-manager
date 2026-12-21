/// <reference types="vite/client" />
import { load } from 'js-yaml';
import sessionsPageYaml from '@/dsl-views/sessions-page.yaml?raw';
import guardrailsPageYaml from '@/dsl-views/guardrails-page.yaml?raw';
import { markMessage } from '@/commons/errorMarks.js';
/** The runners of page `$actions` (`$ctx.<name>`): what the page hands to the workspace. */
export type PageReads = Record<string, (payload?: unknown) => Promise<unknown>>;

/** What the shell fetcher throws for a refusal: the top-level `message` of the body (`strict`: only that), else "message. hint" of the nested error (with the machine code the page acts on in front, as the route kit writes it). */
export function thrownMessage(body: unknown, strict = false): string {
  const record = (body ?? {}) as { message?: unknown; hint?: unknown; error?: { code?: unknown; message?: unknown; hint?: unknown } };
  if (typeof record.message === 'string') {
    return typeof record.hint === 'string' ? `${record.message.replace(/\.$/, '')}. ${record.hint}` : record.message;
  }
  // `strict`: what the real shell fetcher does. It throws the top-level `message` and NOTHING else, so a body with only the nested error gives an error with no readable text (the page then says "its error could not be read").
  if (strict) {
    return '';
  }
  const { code, message, hint } = record.error ?? {};
  const text = typeof message === 'string' ? (typeof hint === 'string' ? `${message.replace(/\.$/, '')}. ${hint}` : message) : 'The server refused the request.';
  return markMessage(typeof code === 'string' ? code : undefined, text);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The URL with every query pair `name={key?}` whose value is empty or missing removed (the page runner does the same); the `?` goes with the last pair. */
function dropEmptyOptionals(template: string, fields: Record<string, unknown>): string {
  const at = template.indexOf('?');
  if (at < 0) {
    return template;
  }
  const kept = template
    .slice(at + 1)
    .split('&')
    .filter((pair) => {
      const match = /=\{([^}?]+)\?\}$/.exec(pair);
      const value = match === null ? 'present' : fields[match[1]!];
      return value !== undefined && value !== null && value !== '';
    });
  return kept.length === 0 ? template.slice(0, at) : `${template.slice(0, at)}?${kept.join('&')}`;
}

/** The runner of one GET: the URL template with its `{placeholders}` filled from the payload, sent to the `fetch` the test stubbed (the shell fetcher's part). */
function backedRead(name: string, template: string): (payload?: unknown) => Promise<unknown> {
  return async (payload?: unknown): Promise<unknown> => {
    const fields = isRecord(payload) ? payload : {};
    // An optional query value (`name={key?}`) with no value drops its whole `name=` pair, as the page runner does.
    const withoutEmptyOptionals = dropEmptyOptionals(template, fields);
    const url = withoutEmptyOptionals.replace(/\{([^}?]+)\??\}/g, (_, key: string) => {
      const value = fields[key];
      if (value === undefined || value === null || value === '') {
        throw new Error(`[$ctx.${name}] URL placeholder {${key}} has no value in "${template}"`);
      }
      return encodeURIComponent(String(value));
    });
    // Test double of the shell fetcher: the request goes to the `fetch` the test stubbed.
    const response = await fetch(url, { method: 'GET' });
    const body: unknown = await response.json();
    if (!response.ok) {
      throw Object.assign(new Error(thrownMessage(body)), { status: response.status });
    }
    return body;
  };
}

/**
 * The runners of the GET `$actions` of the Agents page (the on-demand reads: `$ctx.readLog`, `$ctx.listFolders`...), built from `sessions-page.yaml` itself and answered by the
 * stubbed `fetch` (`stubFetch` of testFetch): the URL is the template with its `{placeholders}` filled from the payload (encoded; an empty or missing one fails before any
 * request, as `strictParams` does), the answer is the body, and a refusal rejects with the message of the route (what the shell fetcher throws). The request carries no body.
 */
export function fetchBackedReads(pageYaml: string = sessionsPageYaml, pageName: string = 'sessions-page.yaml'): PageReads {
  const page = load(pageYaml) as { $queries?: Record<string, { $type?: string; url?: string }> };
  if (page.$queries === undefined) {
    throw new Error(`${pageName} has no $queries: the test helper of the page reads is stale`);
  }
  return Object.fromEntries(
    Object.entries(page.$queries).map(([name, query]) => {
      // A typed read is `{ $type: get, url: "/path..." }`: GET only, the url carries no method.
      if (query.$type !== 'get' || typeof query.url !== 'string' || query.url.startsWith('GET ')) {
        throw new Error(`${pageName} $queries.${name} is not a typed read (\`$type: get\` and a bare url): the test helper of the page reads is stale`);
      }
      return [name, backedRead(name, query.url)];
    }),
  );
}

/** The same runners for the `$queries` of the Guardrails page (guardrails-page.yaml). */
export function guardrailsPageReads(): PageReads {
  return fetchBackedReads(guardrailsPageYaml, 'guardrails-page.yaml');
}

/** The runner of a GET page `$sources` entry of the Agents page (`models`, `owned`: read at mount and on `refresh`), answered like the query runners. */
export function fetchBackedSource(name: string): (payload?: unknown) => Promise<unknown> {
  const page = load(sessionsPageYaml) as { $sources?: Record<string, { url?: string }> };
  const url = page.$sources?.[name]?.url;
  // A `$type: http` source writes its url as a bare path (a GET); the legacy form wrote "GET /path".
  if (url === undefined || !(url.startsWith('/') || url.startsWith('GET /'))) {
    throw new Error(`sessions-page.yaml has no GET $sources.${name}: the test helper of the page reads is stale`);
  }
  return backedRead(name, url.startsWith('GET ') ? url.slice('GET '.length) : url);
}

/// <reference types="vite/client" />
import { load } from 'js-yaml';
import sessionsPageYaml from '@/dsl-views/sessions-page.yaml?raw';
import { markMessage } from '@/commons/errorMarks.js';
/** The runners of page `$actions` (`$ctx.<name>`): what the page hands to the workspace. */
export type PageReads = Record<string, (payload?: unknown) => Promise<unknown>>;

/** What the shell fetcher throws for a refusal: the top-level `message` of the body, else "message. hint" of the nested error (with the machine code the page acts on in front, as the route kit writes it). */
export function thrownMessage(body: unknown): string {
  const record = (body ?? {}) as { message?: unknown; hint?: unknown; error?: { code?: unknown; message?: unknown; hint?: unknown } };
  if (typeof record.message === 'string') {
    return typeof record.hint === 'string' ? `${record.message.replace(/\.$/, '')}. ${record.hint}` : record.message;
  }
  const { code, message, hint } = record.error ?? {};
  const text = typeof message === 'string' ? (typeof hint === 'string' ? `${message.replace(/\.$/, '')}. ${hint}` : message) : 'The server refused the request.';
  return markMessage(typeof code === 'string' ? code : undefined, text);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * The runners of the GET `$actions` of the Agents page (the on-demand reads: `$ctx.readLog`, `$ctx.listFolders`...), built from `sessions-page.yaml` itself and answered by the
 * stubbed `fetch` (`stubFetch` of testFetch): the URL is the template with its `{placeholders}` filled from the payload (encoded; an empty or missing one fails before any
 * request, as `strictParams` does), the answer is the body, and a refusal rejects with the message of the route (what the shell fetcher throws). The request carries no body.
 */
export function fetchBackedReads(): PageReads {
  const page = load(sessionsPageYaml) as { $actions?: Record<string, { url: string }> };
  if (page.$actions === undefined) {
    throw new Error('sessions-page.yaml has no $actions: the test helper of the page reads is stale');
  }
  return Object.fromEntries(
    Object.entries(page.$actions)
      .filter(([, spec]) => spec.url.startsWith('GET '))
      .map(([name, spec]) => {
        const template = spec.url.slice('GET '.length);
        const runner = async (payload?: unknown): Promise<unknown> => {
          const fields = isRecord(payload) ? payload : {};
          const url = template.replace(/\{([^}]+)\}/g, (_, key: string) => {
            const value = fields[key];
            if (value === undefined || value === null || value === '') {
              throw new Error(`[$ctx.${name}] URL placeholder {${key}} has no value in "${spec.url}"`);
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
        return [name, runner];
      }),
  );
}

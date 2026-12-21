/// <reference types="vite/client" />
import { PageContent, UrlParamContext, type UrlParamService } from '@wadeck-app/dsl-ui';
import { createRegistry, GenericPageRunner, renderChildren, type ComponentRegistryEntry } from '@wadeck-app/dsl-renderer';
import { createTestActionTypes } from '@/dsl-scenarios/testHttpActionTypes.js';
import { createTestHttpSourceType, type Fetcher } from '@/dsl-scenarios/testHttpSourceType.js';
import { compileRoutes, matchScenarioRoute, type ScenarioHandler, type ScenarioInstance } from '@wadeck-app/app-core-sdk/scenarios';
import { render, type RenderResult } from '@testing-library/react';
import { createElement, useMemo, useRef, type ReactElement } from 'react';
import { MemoryRouter, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { vi } from 'vitest';
import sessionsPageYaml from '@/dsl-views/sessions-page.yaml?raw';
import { thrownMessage } from '@/commons/testPageReads.js';
import { TrailSlot } from '@/dsl-components/ui/TrailSlot.js';
import moduleEntries from '@/dsl-components/index.js';
import scenarios from '@/dsl-scenarios/index.js';

/** The route of the Agents page in the manifest (`nav /agents`). */
const PAGE_ROUTE = '/agents';

/** The scenario instance of an id; an unknown id throws (never an empty page). */
function instanceOf(id: string): ScenarioInstance {
  const found = scenarios.find((candidate) => candidate.id === id);
  if (found === undefined) {
    throw new Error(`pageHarness: no scenario '${id}' (known: ${scenarios.map((candidate) => candidate.id).join(', ')})`);
  }
  return found.create();
}

/**
 * The answer of the scenario to one request, as the shell would send it to the mock backend. A route the scenario does not hold THROWS naming method and url,
 * so a missing mock route fails the test loudly instead of giving the page an empty answer; a status >= 400 rejects with the message the shell fetcher throws.
 */
function answerer(scenario: ScenarioInstance): (method: string, url: string, body: unknown) => Promise<{ status: number; body: unknown }> {
  const table = compileRoutes(scenario.routes);
  return async (method, url, body) => {
    const parsed = new URL(url, 'http://localhost');
    const matched = matchScenarioRoute(table, method, parsed.pathname);
    if (matched === undefined) {
      throw new Error(`pageHarness: the scenario has no route for '${method} ${parsed.pathname}' (requested as '${method} ${url}'): add it to the scenario, the page asked for it`);
    }
    const response = await matched.handler({ method, path: parsed.pathname, params: matched.params, query: parsed.searchParams, body });
    return { status: response.status ?? 200, body: response.body };
  };
}

/** The JSON body of a request, as the shell stand-in sends it. */
function parseBody(text: string): unknown {
  const parsed: unknown = JSON.parse(text);
  return parsed;
}

/** The shell's `PageContent` is a built-in of the host registry, not an entry the module ships: this entry draws the real component. */
const pageContentEntry: ComponentRegistryEntry = {
  name: 'PageContent',
  category: 'disposition',
  tags: ['content'],
  render: ({ node, registry, ctx }) => createElement(PageContent, { sections: renderChildren(node['sections'], registry, ctx), ...(typeof node['maxWidth'] === 'string' ? { maxWidth: node['maxWidth'] as 'full' } : {}) }),
};

/** The registry of the page: the real components of the module under the names the shell gives them (`agent-manager:<Name>`) and the page's `PageContent`. */
function pageRegistry() {
  return createRegistry([pageContentEntry, ...moduleEntries.map((entry) => ({ ...entry, name: `agent-manager:${entry.name}` }))]);
}

/** What the shell's URL-param service does: the parameters of the page are the query string of the router. */
function RouterUrlParams({ children }: { children: ReactElement }) {
  const [params, setParams] = useSearchParams();
  // As the RouterProvider of dsl-ui: react-router builds a functional update from the params of the last RENDER, so two writes of one tick (a started thread selects its
  // session, then the dialog closes) would erase each other. The params the next write builds on move on with every write and fall back to the location once it changes.
  const committed = useRef(params);
  const latest = useRef(params);
  if (committed.current !== params) {
    committed.current = params;
    latest.current = params;
  }
  const service = useMemo<UrlParamService>(
    () => ({
      get: (key) => params.get(key),
      set: (key, value, opts) => {
        const next = new URLSearchParams(latest.current);
        if (value === null) {
          next.delete(key);
        } else {
          next.set(key, value);
        }
        for (const removed of opts?.remove ?? []) {
          next.delete(removed);
        }
        latest.current = next;
        setParams(next);
      },
    }),
    [params, setParams],
  );
  return createElement(UrlParamContext.Provider, { value: service }, children);
}

/** Same ordering as the shell: the router is the ancestor of everything, the header slot of the page (tests have no shell header) comes after the page. */
function Page({ fetcher, onSearch }: { fetcher: Fetcher; onSearch: (search: string) => void }) {
  // The address the page holds now, for the tests that check what a click wrote into it.
  onSearch(useLocation().search);
  // The shell's `navigate` is not needed by the Agents page; the hook only proves a router is mounted above (a missing one fails here with the router's own message).
  useNavigate();
  // As ModuleView of the shell: one `http` source type per fetcher, so the `$type: http` sources of the page run the way they do there.
  const sourceTypes = useMemo(() => ({ http: createTestHttpSourceType(fetcher) }), [fetcher]);
  // And the `http` / `get` action types, over the same fetcher (the typed `$actions` / `$queries` of the page).
  const actionTypes = useMemo(() => createTestActionTypes(fetcher), [fetcher]);
  const runner = createElement(GenericPageRunner, { yamlText: sessionsPageYaml, registry: pageRegistry(), pageKey: PAGE_ROUTE, sourceTypes, actionTypes });
  return createElement(RouterUrlParams, null, createElement(TrailSlot, null, runner));
}

export interface MountedPage extends RenderResult {
  /** The requests the page sent so far ('METHOD /path?query'), in order. */
  requests: string[];
  /** The query string of the address now ('?session=...&thread=...', empty without one). */
  search: () => string;
}

/**
 * Mounts the REAL Agents page (`sessions-page.yaml` through `GenericPageRunner`, the module's real registry, a MemoryRouter at /agents) over the mock backend of a
 * scenario (`scenarios` id): every request (the page's `$sources` and `$actions` through `fetcher`, the components' own reads through the global `fetch` the shell stand-in
 * of test-setup uses) is answered by the scenario's route table. Needs the `ui` (jsdom) project: a test using it is named `*.page.test.ts` (vitest.config.ts). No JSX here (`.tsx` is only allowed in src/dsl-components), hence `createElement`. The caller restores `fetch` with `vi.unstubAllGlobals()` in an `afterEach`.
 */
export function mountPage(scenarioId: string, options: { search?: string; routes?: Readonly<Record<string, ScenarioHandler>>; strictShell?: boolean } = {}): MountedPage {
  const scenario = instanceOf(scenarioId);
  // `routes` replaces routes of the scenario for this mount (a held or failing answer of one source).
  const answer = answerer({ ...scenario, routes: { ...scenario.routes, ...options.routes } });
  // `strictShell`: a refusal throws only its top-level `message`, as the real shell fetcher does (a mock error body with only the nested error is then unreadable, as it is live).
  const strict = options.strictShell === true;
  const requests: string[] = [];
  const send = async (method: string, url: string, body: unknown): Promise<{ status: number; body: unknown }> => {
    requests.push(`${method} ${url}`);
    return answer(method, url, body);
  };
  const fetcher = async (spec: string, _params?: Record<string, string>, body?: unknown): Promise<unknown> => {
    // As the shell fetcher: "METHOD /path", or a bare "/path" (what a `$type: http` source sends) which is a GET.
    const space = spec.indexOf(' ');
    const method = space < 0 ? 'GET' : spec.slice(0, space);
    const answered = await send(method, space < 0 ? spec : spec.slice(space + 1), body);
    if (answered.status >= 400) {
      throw Object.assign(new Error(thrownMessage(answered.body, strict)), { status: answered.status });
    }
    return answered.body;
  };
  // A test double that reaches the global `fetch` (a component that still calls it, `fetchBackedReads`) is answered by the same table.
  vi.stubGlobal('fetch', async (input: string, init?: { method?: string; body?: string }): Promise<Response> => {
    const answered = await send(init?.method ?? 'GET', String(input), init?.body === undefined ? undefined : parseBody(init.body));
    return { ok: answered.status < 400, status: answered.status, json: async () => answered.body } as unknown as Response;
  });
  // jsdom has no scrollIntoView (the log and the list scroll the selected row into view): a no-op, nothing in a test looks at the scroll.
  if (typeof Element.prototype.scrollIntoView !== 'function') {
    Element.prototype.scrollIntoView = (): void => undefined;
  }
  let search = options.search ?? '';
  const result = render(createElement(MemoryRouter, { initialEntries: [`${PAGE_ROUTE}${options.search ?? ''}`] }, createElement(Page, { fetcher, onSearch: (value: string) => (search = value) })));
  return Object.assign(result, { requests, search: () => search });
}

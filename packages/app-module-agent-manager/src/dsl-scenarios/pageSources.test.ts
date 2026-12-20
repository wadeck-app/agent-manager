/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import sessionsPageYaml from '../dsl-views/sessions-page.yaml?raw';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager';

/** The `GET` source urls of the Agents page, with the module base: a scenario with no route for one of them blanks the whole page ("Scenario has no route for GET ..."). */
function pageSourceRoutes(): string[] {
  const yaml: string = sessionsPageYaml;
  // A `$type: http` source writes a bare path (a GET); a "GET /path" is the legacy form. The writes ("POST ...") are not matched.
  const urls = [...yaml.matchAll(/^\s+url:\s+(GET\s+\S+|\/api\/\S+)\s*$/gm)].map((match) => (match[1]!.startsWith('GET ') ? match[1]! : `GET ${match[1]!}`));
  if (urls.length === 0) {
    throw new Error('no source url was found in sessions-page.yaml: the pattern of this test is stale');
  }
  // A `{placeholder}` in a url (`{session}`, `{sessionId}`, a query value of an on-demand read) is a route parameter of the scenario; the query string is not part of the route.
  return urls.map((url) => url.replace(/\?.*$/, '').replace(/\{[^}]+\}/g, ':id'));
}

describe('every scenario answers every source of the Agents page', () => {
  const needed = pageSourceRoutes();
  it.each(scenarios.map((scenario) => [scenario.id, scenario] as const))('%s', (_id, scenario) => {
    const table = scenario.create().routes;
    const missing = needed.filter((route) => {
      const [method, path] = route.split(/\s+/);
      const wanted = `${method} ${path!.replace('/api/modules/agent-manager', BASE)}`;
      return table[wanted] === undefined && Object.keys(table).every((key) => key.replace(/:[^/]+/g, ':p') !== wanted.replace(/:[^/]+/g, ':p'));
    });
    expect(missing, `the scenario "${scenario.id}" has no route for ${missing.join(', ')}`).toEqual([]);
  });
});

import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountPage } from './pageHarness.js';

afterEach(() => vi.unstubAllGlobals());

const BASE = '/api/modules/agent-manager';

/** The path of a request without its query ('GET /api/...'). */
function pathOf(request: string): string {
  return request.split('?')[0]!;
}

/** How many times each route was requested. */
function counts(requests: string[]): Record<string, number> {
  const result: Record<string, number> = {};
  for (const request of requests) {
    result[pathOf(request)] = (result[pathOf(request)] ?? 0) + 1;
  }
  return result;
}

describe('the page sources at mount', () => {
  it('each page source is requested once when the page mounts with a selected session', async () => {
    const page = mountPage('transport-switch', { search: '?session=00000000-0000-4000-8000-000000000060' });
    await screen.findAllByText('Transport switch');
    // Let every mount effect and every answer settle (no 5 s tick elapses in this window).
    await new Promise((resolve) => setTimeout(resolve, 600));
    await waitFor(() => expect(page.requests.length).toBeGreaterThan(0));
    const perRoute = counts(page.requests);
    const repeated = Object.entries(perRoute).filter(([, count]) => count > 1);
    expect(repeated, `requests in order:\n${page.requests.join('\n')}`).toEqual([]);
  });

  // Typed sources publish each answer alone: a slow `guardrails` must not hold the rows of `sessions` (the legacy batch waited for every source of the load).
  it('the rows show while the guardrails overview has not answered', async () => {
    const page = mountPage('liveness-unproved', { routes: { [`GET ${BASE}/guardrails/overview`]: () => new Promise(() => undefined) } });
    await screen.findAllByText('Liveness unproved');
    expect(page.requests.map(pathOf)).toContain(`GET ${BASE}/guardrails/overview`);
  });

  it('a held source causes no repeated request of another one (no full-batch reload)', async () => {
    const page = mountPage('liveness-unproved', { routes: { [`GET ${BASE}/guardrails/overview`]: () => new Promise(() => undefined) } });
    await screen.findAllByText('Liveness unproved');
    await new Promise((resolve) => setTimeout(resolve, 300));
    const repeated = Object.entries(counts(page.requests)).filter(([, count]) => count > 1);
    expect(repeated, `requests in order:\n${page.requests.join('\n')}`).toEqual([]);
  });
});

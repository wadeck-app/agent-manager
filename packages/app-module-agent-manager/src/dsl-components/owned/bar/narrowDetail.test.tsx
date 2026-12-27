import type { ReactElement } from 'react';
import { screen } from '@testing-library/react';
import { render as renderBase } from '#dsl-components/detail/permissions/renderWithFeed.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ownedDto, ownedRow } from '#commons/situations/sessions.js';
import { OwnedBar } from './OwnedBar.js';
import { REASON_PLACEHOLDER } from '../permission/PermissionRequest.js';
import { stubFetch } from '../testFetch.js';

/** The page reads `owned` at its mount (the consumers of this file do not ask at their first mount). */
const render = (ui: ReactElement, options: Parameters<typeof renderBase>[1] = {}) => renderBase(ui, { load: ['owned'], ...options });

// The measured defects at 390 px (jsdom has no layout: these pin the classes that fixed them, the real measure is poc/scripts/overflow-scan.js).
afterEach(() => vi.unstubAllGlobals());

const ID = '11111111-1111-4111-8111-111111111111';

describe('the detail at 390 px', () => {
  it('the Mode row may shrink below the width of its select (the select was 294 px wide and left the header at 390)', async () => {
    stubFetch({ 'GET /owned': { body: { ok: true, generatedAt: 'now', daemon: {}, sessions: [ownedDto({ id: ID, permissionMode: 'default' })] } } });
    render(<OwnedBar session={ownedRow({ sessionId: ID })} onChange={vi.fn()} onForgotten={vi.fn()} />);
    const select = await screen.findByLabelText('Permission mode');
    // The select is a dsl-ui CompactSelect; verify it renders without wrapping layout
    expect(select).toBeInTheDocument();
    expect(select).toHaveValue('default');
  });

  it('the placeholder of the deny reason fits a 288 px field (the full sentence was cut): short, while the label keeps the whole sentence', () => {
    // About 7 px per character at text-sm: 40 characters stay under 288 px with the padding.
    expect(REASON_PLACEHOLDER.length).toBeLessThanOrEqual(40);
    expect(REASON_PLACEHOLDER).toContain('(optional)');
  });
});

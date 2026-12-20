import { UrlParamContext, type UrlParamService } from '@wadeck-app/dsl-ui';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AgentWorkspace } from '../components/AgentWorkspace.js';
import { GuardrailsPage } from '../components/GuardrailsPage.js';
import { PageNote } from '../components/PageNote.js';
import { row } from '@/commons/situations/sessions.js';
import { TrailSlot } from './TrailSlot.js';

// The two forks that carry the module font are replaced by a marked element: this file checks WHICH element is the root of each page (the font itself is the fork's, tested in dsl-forks).
vi.mock('@/dsl-forks/PageFontRoot.js', () => ({
  PageFontRoot: ({ children, elementRef, fill: _fill, spaced: _spaced, ...rest }: { children: ReactNode; elementRef?: { current: HTMLDivElement | null }; fill?: boolean; spaced?: boolean }) => (
    <div data-font-root="" ref={elementRef} {...rest}>
      {children}
    </div>
  ),
}));
vi.mock('@/dsl-forks/PageFontCard.js', () => ({ PageFontCard: ({ children }: { children: ReactNode }) => <div data-font-root="">{children}</div> }));

const NO_PARAMS: UrlParamService = { get: () => null, set: () => undefined };

afterEach(() => vi.unstubAllGlobals());

describe('the root element of each page is the one that carries the module font', () => {
  it('the note page', () => {
    const { container } = render(<PageNote text="hello" />);
    expect(container.children).toHaveLength(1);
    expect(container.firstElementChild).toHaveAttribute('data-font-root');
  });

  it('the workspace page: the workspace box is the font root', () => {
    const { container } = render(
      <UrlParamContext.Provider value={NO_PARAMS}>
        <TrailSlot>
          <AgentWorkspace sessions={[row({ folder: 'shop' })]} />
        </TrailSlot>
      </UrlParamContext.Provider>,
    );
    expect(container.querySelector('[data-agent-workspace]')).toHaveAttribute('data-font-root');
  });

  it('the guardrails page', () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true, denials: [] }) }) as unknown as Response));
    const { container } = render(<GuardrailsPage />);
    expect(container.children).toHaveLength(1);
    expect(container.firstElementChild).toHaveAttribute('data-font-root');
  });
});

import { screen } from '@testing-library/react';
import { render } from '../permissions/renderWithFeed.js';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { row } from '#commons/situations/sessions.js';
import { DEFAULT_UI_VARIANTS } from '#dsl-components/logic/uiVariants.js';
import { DaemonStateProvider } from '#dsl-components/owned/DaemonState.js';
import { stubFetch } from '#dsl-components/owned/testFetch.js';
import { UiVariantsContext } from '#dsl-components/ui/UiVariants.js';
import { DetailHeader } from './DetailHeader.js';
import { LivenessChip, livenessUnproved } from './LivenessChip.js';

afterEach(() => vi.unstubAllGlobals());

const UNPROVED = { livenessCheck: 'unknown', livenessDetail: 'the registry file has no procStart: nothing proves that the pid is still the process that wrote it' } as const;

describe('the "not proved running" chip of the detail header', () => {
  it('says it in words, with the reason as the accessible name, for an alive session whose check could not be made', () => {
    render(<LivenessChip session={row(UNPROVED)} />);
    const chip = screen.getByText('Not proved running').closest('[data-liveness-unproved]');
    expect(chip).not.toBeNull();
    expect(chip).toHaveAttribute('aria-label', expect.stringContaining('no procStart'));
    // Not the colour alone: the chip is focusable so that the tooltip is reachable with the keyboard.
    expect(chip).toHaveAttribute('tabindex', '0');
  });

  it('explains in its tooltip what is known and what is not', async () => {
    render(<LivenessChip session={row(UNPROVED)} />);
    await userEvent.hover(screen.getByText('Not proved running'));
    expect(await screen.findAllByText(/a reused process id cannot be excluded/)).not.toHaveLength(0);
    expect(screen.getAllByText(/no procStart/).length).toBeGreaterThan(0);
  });

  it.each([
    ['proved', { livenessCheck: 'proc-start' }],
    ['pid-only (check off or dead pid)', { livenessCheck: 'pid-only' }],
    ['absent (a row with no registry file)', {}],
    ['unknown but not alive (the row says dead)', { ...UNPROVED, alive: false }],
  ] as const)('draws nothing for a session that is %s', (_label, overrides) => {
    const session = row(overrides);
    expect(livenessUnproved(session)).toBe(false);
    const { container } = render(<LivenessChip session={session} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('is in the header of the open agent, in the actions area', () => {
    stubFetch({ 'GET /owned': { body: { ok: true, generatedAt: 'now', daemon: {}, sessions: [] } } });
    const { container } = render(
      <UiVariantsContext.Provider value={DEFAULT_UI_VARIANTS}>
        <DaemonStateProvider down={false}>
          <DetailHeader session={row(UNPROVED)} now={2_000_000} busy={false} onBack={vi.fn()} onTogglePin={vi.fn()} onMarkSeen={vi.fn()} onOwnedChange={vi.fn()} onForgotten={vi.fn()} onForked={vi.fn()} onOpenSource={vi.fn()} />
        </DaemonStateProvider>
      </UiVariantsContext.Provider>,
    );
    expect(container.querySelector('header [data-liveness-unproved]')).toHaveTextContent('Not proved running');
  });
});

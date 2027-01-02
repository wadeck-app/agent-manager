import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SessionsTable } from '#dsl-components/components/SessionsTable.js';
import { row } from '#commons/situations/sessions.js';
import { HostBadge } from '#dsl-components/owned/bar/OwnedChips.js';
import { OwnedStateChip } from '#dsl-components/owned/bar/OwnedStateChip.js';
import { Chip, type ChipVariant } from './Chip.js';
import { CountBadge } from './CountBadge.js';
import { StateChip } from './StateChip.js';

describe('Chip', () => {
  it('renders all six variants: neutral, info, warning, danger, success, and purple', () => {
    const variants: ChipVariant[] = ['neutral', 'info', 'warning', 'danger', 'success', 'purple'];
    for (const variant of variants) {
      const { unmount } = render(<Chip variant={variant}>{variant}</Chip>);
      const chip = screen.getByText(variant);
      expect(chip).toBeInTheDocument();
      expect(chip.textContent).toContain(variant);
      unmount();
    }
  });

  it('shows an optional icon as decoration, and lets the caller add attributes and a class', () => {
    render(
      <Chip variant="danger" icon={<svg data-testid="ic" />} data-x="1">
        Needs you
      </Chip>,
    );
    const chip = screen.getByText('Needs you');
    expect(chip).toHaveAttribute('data-x', '1');
    expect(screen.getByTestId('ic').parentElement).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('CountBadge', () => {
  it('shows its count', () => {
    render(<CountBadge tone="primary">12</CountBadge>);
    expect(screen.getByText('12')).toBeInTheDocument();
  });
});

describe('every chip of the module renders correctly', () => {
  it('host chips, the owned state chip, the state chip, the table harness chip all render', () => {
    const { container } = render(
      <>
        <HostBadge session={{ launchedBy: 'agent-manager', host: 'stream-json' }} />
        <OwnedStateChip session={{ launchedBy: 'agent-manager', ownedState: 'exited', ownedRawState: undefined, registryPending: false, pendingPermissions: 0, host: 'hc' }} />
        <StateChip state="needs-you" />
      </>,
    );
    // dsl-ui Badges: verify they render with data attributes
    const hostBadge = container.querySelector('[data-host-badge]');
    expect(hostBadge).not.toBeNull();
    expect(hostBadge?.textContent).toBeTruthy();

    const ownedBadge = container.querySelector('[data-owned-state]');
    expect(ownedBadge).not.toBeNull();
    expect(ownedBadge?.textContent).toBeTruthy();

    const stateBadge = container.querySelector('[data-state-chip]');
    expect(stateBadge).not.toBeNull();
    expect(stateBadge).toHaveTextContent('Needs you');

    const table = render(<SessionsTable rows={[row({ harness: 'Claude Code 2.1.325' })]} />);
    // The harness badge renders in the table with its text
    expect(table.container).toHaveTextContent('Claude Code 2.1.325');
  });
});

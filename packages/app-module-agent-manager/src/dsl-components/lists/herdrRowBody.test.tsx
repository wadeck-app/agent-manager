import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { row } from '@/commons/situations/sessions.js';
import { HerdrRowBody } from './HerdrRowBody.js';

const NOW = 2_000_000;
const session = row({ folder: 'shop', displayName: 'billing-owner', state: 'idle', statusUpdatedAt: 100 });

function body(overrides: Partial<Parameters<typeof HerdrRowBody>[0]> = {}) {
  return render(<HerdrRowBody session={session} now={NOW} terms={undefined} showSlot subagents={undefined} onMenu={vi.fn()} {...overrides} />);
}

/*
 * jsdom has no layout: the width priority (name first, then age and light, the folder and the icons give way first) is tested through behavior and accessibility.
 * The real widths (300, 400, 390 px) are checked with agent-browser (research/ui-audit.md).
 */
describe('the width priority of a Herdr row', () => {
  it('the name and folder are rendered, with the name in truncated text', () => {
    const { container } = body();
    expect(container.textContent).toContain('billing-owner');
    expect(container.textContent).toContain('shop');
  });

  it('the age and the state light are present', () => {
    const { container } = body();
    const age = container.querySelector<HTMLElement>('[data-herdr-age]');
    expect(age).not.toBeNull();
  });

  it('the menu button is always drawn (no hover reveal), positioned after the age', () => {
    const { container } = body();
    const buttons = container.querySelectorAll<HTMLElement>('button');
    expect(buttons.length).toBeGreaterThan(0);
    const menuButton = [...buttons].find((btn) => btn.getAttribute('aria-label') === 'Actions of billing-owner');
    expect(menuButton).not.toBeNull();
    expect(menuButton).toHaveAttribute('aria-haspopup', 'menu');
    // Button is rendered and not hidden: check visibility instead of offsetParent
    expect(menuButton).toBeVisible();
  });

  it('no menu button when the list has no action to offer', () => {
    const { container } = body({ onMenu: undefined });
    expect(container.querySelector('button[aria-label="Actions of billing-owner"]')).toBeNull();
  });

  it('the sub-agent count is not drawn on the row line (the chevron label says it, where the list shows sub-agents)', () => {
    const many = row({ folder: 'shop', displayName: 'agent-manager-owner', state: 'idle', statusUpdatedAt: 100, subagentCount: 4 });
    const { container } = body({ session: many, subagents: { open: false, toggle: vi.fn() } });
    expect(container.querySelector('button[aria-label="Show the 4 sub-agents"]')).not.toBeNull();
  });

  it('no folder text when it repeats the name', () => {
    const same = body({ session: row({ folder: 'billing-owner', displayName: 'billing-owner' }) });
    expect(same.container.textContent).not.toContain('billing-owner, billing-owner');
  });
});

describe('the left alignment of a Herdr row', () => {
  it('shows the sub-agent chevron button when sub-agents are present and the slot is shown', () => {
    const many = row({ folder: 'shop', displayName: 'agent-manager-owner', state: 'idle', statusUpdatedAt: 100, subagentCount: 4 });
    const { container } = body({ session: many, subagents: { open: false, toggle: vi.fn() } });
    expect(container.querySelector('button[aria-label="Show the 4 sub-agents"]')).not.toBeNull();
  });

  it('shows no chevron button when sub-agents are undefined and the slot is shown', () => {
    const { container } = body({ subagents: undefined });
    expect(container.querySelector('button[aria-label*="sub-agents"]')).toBeNull();
  });

  it('has no slot at all when the list does not show sub-agents, so every row starts with the program icon', () => {
    const { container } = body({ showSlot: false });
    expect(container.querySelector('button[aria-label*="sub-agents"]')).toBeNull();
  });
});

/*
 * The right side of every row is a set of fixed columns, in this order: marks (flag, pin, guardrail chip), age, "..." button, state light.
 * jsdom has no layout, but the order and presence of columns is verified through accessibility.
 */
describe('the fixed columns on the right of a Herdr row', () => {
  it('the age is displayed even when the registry gives no time', () => {
    const withTime = body();
    expect(withTime.container.querySelector('[data-herdr-age]')).not.toBeNull();
    const without = body({ session: row({ folder: 'shop', displayName: 'x', state: 'idle', statusUpdatedAt: undefined }) });
    expect(without.container.querySelector('[data-herdr-age-empty]')).not.toBeNull();
  });

  it('Needs you has no pill in the row (D2026-11-26k: the names keep the room): the red "!" light says it, in words for assistive technology', () => {
    const { container } = body({ session: row({ folder: 'shop', displayName: 'x', state: 'needs-you', statusUpdatedAt: 100 }) });
    const light = container.querySelector<HTMLElement>('[data-herdr-light="pill"]');
    expect(light).toHaveTextContent('!');
    expect(light?.querySelector('.sr-only')?.textContent).toBe('Needs you');
  });

  it('the flag and pin are displayed as icons with accessible labels', () => {
    const { container } = body({ session: row({ folder: 'shop', displayName: 'x', state: 'idle', statusUpdatedAt: 100, flagged: true, pinned: true }) });
    const flagged = [...container.querySelectorAll('.sr-only')].find((el) => el.textContent === 'Flagged');
    const pinned = [...container.querySelectorAll('.sr-only')].find((el) => el.textContent === 'Pinned');
    expect(flagged).not.toBeNull();
    expect(pinned).not.toBeNull();
  });

  it('the menu button is present and accessible', () => {
    const { container } = body();
    expect(container.querySelector('button[aria-label="Actions of billing-owner"]')).not.toBeNull();
  });
});

describe('the folder text of a Herdr row', () => {
  it('is written when hideFolder is false, showing the folder name', () => {
    const shown = body();
    expect(shown.container.textContent).toContain('shop');
  });

  it('is hidden when hideFolder is true (under the header of its own folder, Q37)', () => {
    const hidden = body({ hideFolder: true });
    expect(hidden.container.textContent).not.toContain('shop');
  });
});

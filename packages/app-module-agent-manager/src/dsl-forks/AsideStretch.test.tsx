import { render, screen } from '@testing-library/react';
import { HorizontalStack } from '@wadeck-app/dsl-ui';
import { describe, expect, it } from 'vitest';
import { AsidePanelShell } from './AsidePanelShell.js';
import { CollapsedAsideRail } from './CollapsedAsideRail.js';

// 2026-12-21 (kuf7vb71): the log sits in a dsl-ui HorizontalStack, whose default is align-items: center. An aside without a stretch of its own is as tall as its content and
// is centred in the column (its content started at y=395 of 91..1000). jsdom has no layout: the contract is the computed align-self of the aside, which beats the parent.
describe('the right aside fills the height of the log row', () => {
  it('the open panel stretches whatever the row aligns to', () => {
    render(
      <HorizontalStack fill>
        <AsidePanelShell ariaLabel="Sub-agents" phone={false} wide={false}>
          <p>panel</p>
        </AsidePanelShell>
      </HorizontalStack>,
    );
    expect(getComputedStyle(screen.getByRole('complementary', { name: 'Sub-agents' })).alignSelf).toBe('stretch');
  });

  it('the collapsed rail stretches too (its border runs the full height)', () => {
    render(
      <HorizontalStack fill>
        <CollapsedAsideRail ariaLabel="Sub-agents">
          <p>rail</p>
        </CollapsedAsideRail>
      </HorizontalStack>,
    );
    expect(getComputedStyle(screen.getByRole('complementary', { name: 'Sub-agents' })).alignSelf).toBe('stretch');
  });
});

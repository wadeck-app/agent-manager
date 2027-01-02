import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountPage } from './pageHarness.js';

afterEach(() => vi.unstubAllGlobals());

describe('the Agents page before its first answer', () => {
  it('shows the loading spinner with its label at once (the sessions source is undefined), never a blank area', () => {
    mountPage('page-loading');
    expect(screen.getByText('Reading the Claude Code sessions...')).toBeInTheDocument();
  });

  it('the spinner is gone once the sessions answered', async () => {
    mountPage('liveness-unproved');
    await screen.findAllByText('Liveness unproved');
    expect(screen.queryByText('Reading the Claude Code sessions...')).toBeNull();
  });
});

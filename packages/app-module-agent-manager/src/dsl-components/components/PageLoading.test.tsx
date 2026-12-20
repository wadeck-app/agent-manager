import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageLoading } from './PageLoading.js';

const LABEL = 'Reading the Claude Code sessions...';

describe('PageLoading', () => {
  it('shows the spinner with its label while the source has not answered (undefined)', () => {
    render(<PageLoading answer={undefined} label={LABEL} />);
    expect(screen.getByText(LABEL)).toBeInTheDocument();
  });

  it('shows nothing once the source answered ok', () => {
    const { container } = render(<PageLoading answer={{ ok: true, sessions: [] }} label={LABEL} />);
    expect(screen.queryByText(LABEL)).toBeNull();
    expect(container.textContent).toBe('');
  });

  it('shows nothing once the source answered with an error (the page shows it)', () => {
    const { container } = render(<PageLoading answer={{ ok: false, errorText: 'boom' }} label={LABEL} />);
    expect(screen.queryByText(LABEL)).toBeNull();
    expect(container.textContent).toBe('');
  });
});

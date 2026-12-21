import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ComposerBanners } from './ComposerBanners.js';

const base = { onRetry: undefined, problems: [], notes: [], action: undefined };

describe('ComposerBanners', () => {
  it('says nothing while the reply status is only loading: a transient successful check is not worth a banner', () => {
    render(<ComposerBanners {...base} block={{ kind: 'checking', text: 'Checking how to reach the session...' }} />);
    expect(screen.queryByText(/Checking how to reach/)).toBeNull();
  });

  it('still says why sending is blocked when the check ends in a real block', () => {
    render(<ComposerBanners {...base} block={{ kind: 'blocked', text: 'This session has ended.' }} />);
    expect(screen.getByText(/This session has ended/)).toBeTruthy();
  });
});

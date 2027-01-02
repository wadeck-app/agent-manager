import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GROUP_ORDER } from '#dsl-components/logic/states.js';
import { GROUP_STATE_EDGE, GroupHeaderName, groupHeaderBox, groupHeaderCount } from './groupHeaderLook.js';

describe('the group header looks (A/B ui-group-header)', () => {
  it('the name renders for each variant (herdr, bar, pill)', () => {
    const { rerender } = render(<GroupHeaderName variant="herdr" text="shop" textClass="text-muted" />);
    expect(screen.getByText('shop')).toBeInTheDocument();
    rerender(<GroupHeaderName variant="bar" text="shop" textClass="text-muted" />);
    expect(screen.getByText('shop')).toBeInTheDocument();
    rerender(<GroupHeaderName variant="pill" text="shop" textClass="text-muted" />);
    expect(screen.getByText('shop')).toBeInTheDocument();
  });
});

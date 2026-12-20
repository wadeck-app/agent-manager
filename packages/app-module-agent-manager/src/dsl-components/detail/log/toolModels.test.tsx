import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { toolCall } from '@/commons/situations/logEntries.js';
import { callModel } from './toolModels.js';

// A tool row is one line (user 2026-12-19): the time keeps its room. On a narrow row "2.4 s" broke into "2.4" over "s" because its text could wrap.
describe('the trailing part of a tool call row', () => {
  it('the duration never breaks onto two lines', () => {
    const model = callModel(toolCall('a', { status: 'ok', durationMs: 2400, startedAt: 1_000, finishedAt: 3_400 }));
    const { container } = render(<>{model.trailing}</>);
    expect(screen.getByText('2.4 s')).toBeInTheDocument();
    expect(container.querySelector('[class*="whitespace-nowrap"]')).toHaveTextContent('2.4 s');
  });
});

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { chatClassesOf } from '#commons/chatLayoutClasses.js';
import { assistantText, userPrompt } from '#commons/situations/logEntries.js';
import { DEFAULT_CHAT_LAYOUT } from '#dsl-components/logic/log/chatLayoutPref.js';
import { ChatLayoutProvider } from '#dsl-components/ui/ChatLayoutContext.js';
import { ChatFrame } from './ChatFrame.js';
import { describeEntry } from '../rows/rowModel.js';

const NO_CONTEXT = { isOpen: () => false, toggle: () => undefined };
const UUID = '11111111-0000-4000-8000-000000000001';

function frame(entry: ReturnType<typeof userPrompt>, props: { onThread?: () => void } = {}) {
  const model = describeEntry({ ...entry, uuid: UUID } as typeof entry);
  return (
    <ChatLayoutProvider layout="mirror" setLayout={() => undefined}>
      <ChatFrame model={model} open={false} onToggle={() => undefined} context={NO_CONTEXT} now={5_000} highlighted={false} {...props} />
    </ChatLayoutProvider>
  );
}

describe('the mirror layout (the default)', () => {
  it('is the default of the saved layout', () => {
    expect(DEFAULT_CHAT_LAYOUT).toBe('mirror');
  });

  it('the two senders sit on opposite sides and the agent column is wider than yours', () => {
    const { user, assistant } = chatClassesOf('mirror');
    expect(user.outer).not.toBe(assistant.outer);
    expect(user.card).not.toBe(assistant.card);
    expect(user.tone).not.toBe(assistant.tone);
    // The cap of a side is on its wrapper when it has one (a percentage of the row), else on its card.
    const maxWidth = (side: { card: string; wrapper?: string }) => Number(/max-w-\[(\d+)%\]/.exec(side.wrapper ?? side.card)?.[1]);
    expect(maxWidth(user)).toBeLessThan(maxWidth(assistant));
  });

  // AGENT-66: muted-bg is a fixed theme token, only 3 points of luminance above the log in dark (measured 0.132 vs 0.099); a veil of the text colour follows whatever is behind, in light and dark.
  it('the agent fill is a veil of the text colour (follows the surface), not the fixed muted-bg token', () => {
    const { assistant } = chatClassesOf('mirror');
    expect(assistant.tone).toContain('bg-hover-overlay');
    expect(assistant.tone).not.toContain('bg-muted-bg');
  });

  it('a message of yours keeps its text, its sender, its age and the Thread action', () => {
    const onThread = vi.fn();
    render(frame(userPrompt('u1', 'please fix the build'), { onThread }));
    expect(screen.getByText('please fix the build')).toBeInTheDocument();
    expect(screen.getAllByText('You').length).toBeGreaterThan(0);
    expect(document.querySelector('time')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Thread' }));
    expect(onThread).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-chat-role="user"] [data-chat-card]')).not.toBeNull();
  });

  it('an agent message keeps its markdown, its code copy and its sender', () => {
    render(frame(assistantText('a1', 'Plan:\n\n- first\n- second\n\n```ts\nconst answer = 42;\n```')));
    expect(screen.getByText('first')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
    expect(screen.getAllByText('Claude').length).toBeGreaterThan(0);
    expect(document.querySelector('[data-chat-role="assistant"] [data-chat-card]')).not.toBeNull();
  });
});

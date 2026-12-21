import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chatClassesOf, type ChatLayoutId } from '@/commons/chatLayoutClasses.js';
import { assistantText, userPrompt } from '@/commons/situations/logEntries.js';
import { CHAT_DESIGN_CHOICES, CHAT_DESIGN_IDS, DEFAULT_CHAT_DESIGN, isChatDesignChoice, type ChatDesignChoice } from '@/dsl-components/logic/chatDesignAb.js';
import { CHAT_LAYOUT_IDS } from '@/dsl-components/logic/chatLayoutPref.js';
import { ChatLayoutProvider, useMessageLayout } from '@/dsl-components/ui/ChatLayoutContext.js';
import { ChatFrame } from './ChatFrame.js';
import { CHAT_DESIGNS, chatLayoutOf } from './chatLayouts.js';
import { describeEntry } from './rowModel.js';

const NO_CONTEXT = { isOpen: () => false, toggle: () => undefined };
const UUID = '11111111-0000-4000-8000-000000000001';

function frame(entry: ReturnType<typeof userPrompt>, design: ChatDesignChoice, props: { onThread?: () => void } = {}) {
  const model = describeEntry({ ...entry, uuid: UUID } as typeof entry);
  return (
    <ChatLayoutProvider layout="rule" setLayout={() => undefined} design={design}>
      <ChatFrame model={model} open={false} onToggle={() => undefined} context={NO_CONTEXT} now={5_000} highlighted={false} {...props} />
    </ChatLayoutProvider>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('the chat-message-design A/B test', () => {
  it('six designs plus the saved layout (the default), each with a descriptor, a class table and a one-line hint', () => {
    expect([...CHAT_DESIGN_IDS]).toHaveLength(6);
    expect(DEFAULT_CHAT_DESIGN).toBe('pref');
    expect(Object.keys(CHAT_DESIGNS).sort()).toEqual([...CHAT_DESIGN_IDS].sort());
    expect(Object.keys(CHAT_DESIGN_CHOICES).sort()).toEqual(['pref', ...CHAT_DESIGN_IDS].sort());
    for (const id of CHAT_DESIGN_IDS) {
      expect(chatClassesOf(id).user.card).not.toBe('');
      expect(CHAT_DESIGN_CHOICES[id].hint).not.toContain('\n');
      expect(isChatDesignChoice(id)).toBe(true);
    }
    expect(isChatDesignChoice('slack')).toBe(false);
  });

  it('no design reuses the id of a saved layout, and the descriptor of an id is the one of its table', () => {
    for (const id of CHAT_DESIGN_IDS) {
      expect((CHAT_LAYOUT_IDS as readonly string[]).includes(id)).toBe(false);
      expect(chatLayoutOf(id).id).toBe(id);
    }
    for (const id of CHAT_LAYOUT_IDS) {
      expect(chatLayoutOf(id).id).toBe(id);
    }
  });

  it.each(CHAT_DESIGN_IDS)('%s: the two senders are drawn differently (a different place or a different box), and no two designs share one', (id) => {
    const classes = chatClassesOf(id);
    expect(`${classes.user.outer} ${classes.user.card} ${classes.user.tone}`).not.toBe(`${classes.assistant.outer} ${classes.assistant.card} ${classes.assistant.tone}`);
    for (const other of CHAT_DESIGN_IDS.filter((candidate) => candidate !== id)) {
      expect(JSON.stringify(chatClassesOf(other))).not.toBe(JSON.stringify(classes));
    }
  });

  it.each(CHAT_DESIGN_IDS)('%s: a message of yours keeps its text, its sender, its age and the Thread action', (id) => {
    const onThread = vi.fn();
    render(frame(userPrompt('u1', 'please fix the build'), id, { onThread }));
    expect(screen.getByText('please fix the build')).toBeInTheDocument();
    expect(screen.getAllByText(/^(You|you)$/).length).toBeGreaterThan(0);
    expect(document.querySelector('time')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Thread' }));
    expect(onThread).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-chat-role="user"] [data-chat-card]')).not.toBeNull();
  });

  it.each(CHAT_DESIGN_IDS)('%s: an agent message keeps its markdown, its code copy and its sender', (id) => {
    render(frame(assistantText('a1', 'Plan:\n\n- first\n- second\n\n```ts\nconst answer = 42;\n```'), id));
    expect(screen.getByText('first')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
    expect(screen.getAllByText('Claude').length).toBeGreaterThan(0);
    expect(document.querySelector('[data-chat-role="assistant"] [data-chat-card]')).not.toBeNull();
  });

  it('a design draws a plain row (no Card), the saved layouts keep theirs', () => {
    for (const id of CHAT_DESIGN_IDS) {
      expect(chatClassesOf(id).user.bare).toBe(true);
      expect(chatClassesOf(id).assistant.bare).toBe(true);
    }
    for (const id of CHAT_LAYOUT_IDS) {
      expect(chatClassesOf(id).user.bare).toBeUndefined();
    }
  });

  describe('which layout the log uses', () => {
    const wrap = (layout: 'rule' | 'bubbles', design: ChatDesignChoice | undefined) =>
      function Wrapper({ children }: { children: ReactNode }) {
        return (
          <ChatLayoutProvider layout={layout} setLayout={() => undefined} {...(design === undefined ? {} : { design })}>
            {children}
          </ChatLayoutProvider>
        );
      };

    it('pref follows the saved layout', () => {
      expect(renderHook(() => useMessageLayout(), { wrapper: wrap('bubbles', 'pref') }).result.current).toBe<ChatLayoutId>('bubbles');
    });

    it('a design replaces the saved layout', () => {
      expect(renderHook(() => useMessageLayout(), { wrapper: wrap('bubbles', 'mirror') }).result.current).toBe<ChatLayoutId>('mirror');
    });

    it('with no forced design the stored dock choice applies, and a stored value that is not a choice is ignored with a console warning', () => {
      window.localStorage.setItem('ab.chat-message-design', 'band');
      expect(renderHook(() => useMessageLayout(), { wrapper: wrap('rule', undefined) }).result.current).toBe<ChatLayoutId>('band');
      window.localStorage.setItem('ab.chat-message-design', 'nope');
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      expect(renderHook(() => useMessageLayout(), { wrapper: wrap('rule', undefined) }).result.current).toBe<ChatLayoutId>('rule');
      expect(warn).toHaveBeenCalled();
    });

    it('without a provider the layout is the default one', () => {
      expect(renderHook(() => useMessageLayout()).result.current).toBe<ChatLayoutId>('rule');
    });
  });
});

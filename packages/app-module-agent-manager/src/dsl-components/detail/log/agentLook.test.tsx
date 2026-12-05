import { AbExperiments } from '@wadeck-app/dsl-ui';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import fs from 'node:fs';
import path from 'node:path';
import { Bot } from 'lucide-react';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_UI_VARIANTS, LOG_AGENT_LOOKS, UI_QUESTIONS, UiVariants, UiVariantsContext, type LogAgentLookVariant } from '../deps.js';
import { ChatMessage } from './ChatMessage.js';
import { CHAT_LAYOUTS } from './chatLayouts.js';
import type { RowModel } from './rowModel.js';

beforeEach(() => window.localStorage.clear());

const model = (role: 'user' | 'assistant'): RowModel & { role: 'user' | 'assistant' } => ({
  key: role,
  role,
  icon: Bot,
  iconClass: '',
  label: role === 'user' ? 'You' : 'Claude',
  summary: 'hello',
  tone: 'normal',
  expandable: false,
  body: null,
});

function message(role: 'user' | 'assistant') {
  return <ChatMessage model={model(role)} layout={CHAT_LAYOUTS.rule} body={<span>hello {role}</span>} now={0} ring="" />;
}

function card(role: 'user' | 'assistant'): HTMLElement {
  const outer = document.querySelector(`[data-chat-role="${role}"]`);
  if (outer?.firstElementChild === null || outer === null) {
    throw new Error(`No ${role} message was rendered.`);
  }
  return outer.firstElementChild as HTMLElement;
}

describe('the A/B question of the agent block of the log', () => {
  it('is the first question, defaults to the current look and lists the five colour variants after it', () => {
    expect(Object.keys(UI_QUESTIONS)[0]).toBe('logAgentLook');
    expect(UI_QUESTIONS.logAgentLook.initial).toBe('current');
    expect(DEFAULT_UI_VARIANTS.logAgentLook).toBe('current');
    expect(Object.keys(UI_QUESTIONS.logAgentLook.options)).toEqual([...LOG_AGENT_LOOKS]);
    expect(LOG_AGENT_LOOKS).toHaveLength(6);
  });

  it('without a choice, the agent card has no look attribute (the module is unchanged)', () => {
    render(<UiVariantsContext.Provider value={DEFAULT_UI_VARIANTS}>{message('assistant')}</UiVariantsContext.Provider>);
    expect(card('assistant')).not.toHaveAttribute('data-agent-look');
  });

  it.each(LOG_AGENT_LOOKS.filter((look) => look !== 'current'))('%s sets data-agent-look on the agent card only', (look: LogAgentLookVariant) => {
    render(
      <UiVariantsContext.Provider value={{ ...DEFAULT_UI_VARIANTS, logAgentLook: look }}>
        {message('assistant')}
        {message('user')}
      </UiVariantsContext.Provider>,
    );
    expect(card('assistant')).toHaveAttribute('data-agent-look', look);
    expect(card('assistant')).toHaveAttribute('data-agent-pad', 'yes');
    expect(card('user')).not.toHaveAttribute('data-agent-look');
  });

  it('every look has its four tokens, light and dark, in the stylesheet source', () => {
    const css = fs.readFileSync(path.resolve(__dirname, '../../styles/agents.css'), 'utf8');
    for (const look of LOG_AGENT_LOOKS.filter((value) => value !== 'current')) {
      const block = css.match(new RegExp(`\\[data-agent-look='${look}'\\] \\{([^}]*)\\}`))?.[1];
      if (block === undefined) {
        throw new Error(`styles/agents.css has no block for the look ${look}.`);
      }
      for (const token of ['bg', 'border', 'text', 'muted']) {
        expect(block, `${look} ${token}`).toMatch(new RegExp(`--am-log-agent-${token}: light-dark\\(`));
      }
    }
  });

  it('the dock option chosen is applied, and ignored when the dock is off', async () => {
    const user = userEvent.setup();
    const Probe = () => (
      <UiVariantsContext.Consumer>{(values) => <span data-testid="look">{values.logAgentLook}</span>}</UiVariantsContext.Consumer>
    );
    const page = (enabled: boolean) => (
      <AbExperiments enabled={enabled}>
        <UiVariants>
          <Probe />
        </UiVariants>
      </AbExperiments>
    );
    window.localStorage.setItem('ab.ui-log-agent-look', 'ink');
    const { unmount } = render(page(false));
    expect(screen.getByTestId('look')).toHaveTextContent('current');
    unmount();
    render(page(true));
    expect(screen.getByTestId('look')).toHaveTextContent('ink');
    await user.click(screen.getByRole('button', { name: 'Warm paper' }));
    expect(screen.getByTestId('look')).toHaveTextContent('warm');
    expect(window.localStorage.getItem('ab.ui-log-agent-look')).toBe('warm');
  });
});

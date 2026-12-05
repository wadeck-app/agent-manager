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

  // The tokens of a look: the surface of the whole scroll area, then the four of the agent block. Each is a light-dark(light, dark) pair of hex colours.
  const TOKENS = ['--am-log-surface', '--am-log-agent-bg', '--am-log-agent-border', '--am-log-agent-text', '--am-log-agent-muted'] as const;
  const luminance = (hex: string): number => {
    const channels = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
  };
  const ratio = (a: string, b: string): number => {
    const [x, y] = [luminance(a), luminance(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  function tokensOf(look: string): Record<(typeof TOKENS)[number], { light: string; dark: string }> {
    const css = fs.readFileSync(path.resolve(__dirname, '../../styles/agents.css'), 'utf8');
    const block = css.match(new RegExp(`\\[data-agent-look='${look}'\\],\\s*\\.agents-scope \\[data-log-look='${look}'\\] \\{([^}]*)\\}`))?.[1];
    if (block === undefined) {
      throw new Error(`styles/agents.css has no block for the look ${look} (one selector list for data-agent-look and data-log-look).`);
    }
    const out = {} as Record<(typeof TOKENS)[number], { light: string; dark: string }>;
    for (const token of TOKENS) {
      const pair = block.match(new RegExp(`${token}: light-dark\\((#[0-9a-f]{6}), (#[0-9a-f]{6})\\)`));
      if (pair === null) {
        throw new Error(`The look ${look} has no light-dark(#hex, #hex) value for ${token}.`);
      }
      out[token] = { light: pair[1]!, dark: pair[2]! };
    }
    return out;
  }

  it.each(LOG_AGENT_LOOKS.filter((value) => value !== 'current'))('%s has its five tokens, light and dark, and the contrasts hold', (look) => {
    const tokens = tokensOf(look);
    for (const theme of ['light', 'dark'] as const) {
      const surface = tokens['--am-log-surface'][theme];
      const agent = tokens['--am-log-agent-bg'][theme];
      // The agent block is told apart from the surface by its background (a little) and its rail (clearly): non-text contrast 3:1 or more.
      expect(agent, `${look} ${theme}: agent bg differs from the surface`).not.toBe(surface);
      expect(ratio(agent, surface), `${look} ${theme} bg/bg`).toBeGreaterThanOrEqual(1.1);
      expect(ratio(tokens['--am-log-agent-border'][theme], surface), `${look} ${theme} rail/surface`).toBeGreaterThanOrEqual(3.5);
      expect(ratio(tokens['--am-log-agent-text'][theme], agent), `${look} ${theme} text`).toBeGreaterThanOrEqual(7);
      expect(ratio(tokens['--am-log-agent-muted'][theme], agent), `${look} ${theme} muted/agent`).toBeGreaterThanOrEqual(4.5);
      // The muted text of the rows sits on the surface.
      expect(ratio(tokens['--am-log-agent-muted'][theme], surface), `${look} ${theme} muted/surface`).toBeGreaterThanOrEqual(4.5);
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

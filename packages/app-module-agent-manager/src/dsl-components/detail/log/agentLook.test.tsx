import { AbExperiments } from '@wadeck-app/dsl-ui';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import fs from 'node:fs';
import path from 'node:path';
import { Bot } from 'lucide-react';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_UI_VARIANTS, LOG_AGENT_LOOKS, LOG_SURFACES, UI_QUESTIONS, UiVariants, UiVariantsContext, type LogAgentLookVariant } from '../deps.js';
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

type Rgb = [number, number, number];
const hex = (value: string): Rgb => [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16)) as Rgb;

// The real token values of the theme, read from dsl-ui (light is :root, dark is .dark).
function themeTokens(): Record<'light' | 'dark', Record<string, Rgb>> {
  const css = fs.readFileSync(require.resolve('@wadeck-app/dsl-ui/src/theme.css'), 'utf8');
  const read = (block: string) => {
    const out: Record<string, Rgb> = {};
    for (const [, name, value] of block.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6});/g)) {
      out[name!] = hex(value!);
    }
    return out;
  };
  const light = css.match(/:root,\s*\.light,\s*\[data-theme='light'\] \{([^}]*)\}/)?.[1];
  const dark = css.match(/\.dark,\s*\[data-theme='dark'\] \{([^}]*)\}/)?.[1];
  if (light === undefined || dark === undefined) {
    throw new Error('theme.css of dsl-ui no longer has the :root and .dark token blocks this test reads.');
  }
  return { light: read(light), dark: read(dark) };
}

// color-mix(in srgb, a pct%, b): channels mixed linearly in sRGB, as the browser does.
const mix = (a: Rgb, pct: number, b: Rgb): Rgb => a.map((value, at) => value * (pct / 100) + b[at]! * (1 - pct / 100)) as Rgb;
const luminance = (rgb: Rgb): number => {
  const [r, g, b] = rgb.map((channel) => channel / 255).map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: Rgb, b: Rgb): number => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const CSS = fs.readFileSync(path.resolve(__dirname, '../../styles/agents.css'), 'utf8');
const BLACK: Rgb = [0, 0, 0];
const WHITE: Rgb = [255, 255, 255];
const target = (name: string): Rgb => (name === 'black' ? BLACK : WHITE);

// The step as written in the CSS: the surface behind the log mixed N% with black or white.
function stepOf(look: string): { target: Rgb; pct: number } {
  const block = CSS.match(new RegExp(`\\[data-agent-look='${look}'\\] \\{([^}]*)\\}`))?.[1];
  const found = block?.match(/background-color: color-mix\(in srgb, (black|white) (\d+)%, var\(--am-log-surface, var\(--color-surface\)\)\);/);
  if (found === null || found === undefined) {
    throw new Error(`styles/agents.css has no background-color: color-mix(in srgb, black|white N%, var(--am-log-surface, var(--color-surface))) for the look ${look}.`);
  }
  return { target: target(found[1]!), pct: Number(found[2]) };
}

// The surface behind the log rows for each option of the Log surface question (Current is the page surface).
function logSurface(option: string, tokens: Record<string, Rgb>): Rgb {
  if (option === 'current' || option === 'flat') {
    return tokens.surface!;
  }
  const found = CSS.match(new RegExp(`\\[data-log-surface='${option}'\\] \\{\\s*--am-log-surface: color-mix\\(in srgb, (black|white) (\\d+)%, var\\(--color-surface\\)\\);`));
  if (found === null) {
    throw new Error(`styles/agents.css has no --am-log-surface: color-mix(in srgb, black|white N%, var(--color-surface)) for data-log-surface='${option}'.`);
  }
  return mix(target(found[1]!), Number(found[2]), tokens.surface!);
}

const shade = (look: string, base: Rgb): Rgb => {
  const step = stepOf(look);
  return mix(step.target, step.pct, base);
};
const STEPS = LOG_AGENT_LOOKS.filter((value) => value !== 'current');

describe('the A/B question of the shade of the agent block', () => {
  it('is the first question, defaults to the current look and lists the five darken / lighten steps after it', () => {
    expect(Object.keys(UI_QUESTIONS)[0]).toBe('logAgentLook');
    expect(UI_QUESTIONS.logAgentLook.initial).toBe('current');
    expect(DEFAULT_UI_VARIANTS.logAgentLook).toBe('current');
    expect(Object.keys(UI_QUESTIONS.logAgentLook.options)).toEqual([...LOG_AGENT_LOOKS]);
    expect(LOG_AGENT_LOOKS).toEqual(['current', 'darker-10', 'darker-20', 'darker-35', 'lighter-8', 'lighter-15']);
  });

  it('without a choice, the agent card has no look attribute (the module is unchanged)', () => {
    render(<UiVariantsContext.Provider value={DEFAULT_UI_VARIANTS}>{message('assistant')}</UiVariantsContext.Provider>);
    expect(card('assistant')).not.toHaveAttribute('data-agent-look');
  });

  it.each(STEPS)('%s sets data-agent-look on the agent card only, and nothing else', (look: LogAgentLookVariant) => {
    render(
      <UiVariantsContext.Provider value={{ ...DEFAULT_UI_VARIANTS, logAgentLook: look }}>
        {message('assistant')}
        {message('user')}
      </UiVariantsContext.Provider>,
    );
    expect(card('assistant')).toHaveAttribute('data-agent-look', look);
    expect(card('assistant')).not.toHaveAttribute('data-agent-pad');
    expect(card('user')).not.toHaveAttribute('data-agent-look');
  });

  it.each(['light', 'dark'] as const)('%s: the text and the secondary text keep AA on every step, on every log surface', (theme) => {
    const tokens = themeTokens()[theme];
    // The secondary text of the block: the content colour 85% over the muted one (styles/agents.css).
    const muted = mix(tokens.content!, 85, tokens.muted!);
    for (const option of LOG_SURFACES) {
      const base = logSurface(option, tokens);
      for (const look of STEPS) {
        const bg = shade(look, base);
        expect(ratio(tokens.content!, bg), `${theme} ${option} ${look} text`).toBeGreaterThanOrEqual(4.5);
        expect(ratio(muted, bg), `${theme} ${option} ${look} muted`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it.each(['light', 'dark'] as const)('%s: the steps stay in the theme family and are ordered', (theme) => {
    const tokens = themeTokens()[theme];
    const base = tokens.surface!;
    const order = ['darker-35', 'darker-20', 'darker-10', 'lighter-8', 'lighter-15'];
    const lum = order.map((look) => luminance(shade(look, base)));
    for (let at = 1; at < lum.length; at += 1) {
      if (theme === 'light' && at >= 3) {
        // The light page is already white: nothing lighter exists, the two lighter steps ARE the page (stated in their hints).
        expect(lum[at], `light ${order[at]} is the page`).toBeCloseTo(luminance(base), 6);
        continue;
      }
      expect(lum[at]!, `${theme} ${order[at]} is lighter than ${order[at - 1]}`).toBeGreaterThan(lum[at - 1]!);
    }
    if (theme === 'dark') {
      // Black and white only scale the channels of the slate surface: the blue stays the largest, and the darkest step stays above the search box token.
      for (const look of STEPS) {
        const bg = shade(look, base);
        expect(bg[2], `dark ${look} stays slate-blue`).toBeGreaterThan(bg[0]);
      }
      expect(lum[0]!).toBeGreaterThan(luminance(tokens.bg!));
    }
  });

  it('the dock options chosen are applied, and ignored when the dock is off', async () => {
    const user = userEvent.setup();
    const Probe = () => (
      <UiVariantsContext.Consumer>{(values) => <span data-testid="look">{`${values.logAgentLook}/${values.logSurface}`}</span>}</UiVariantsContext.Consumer>
    );
    const page = (enabled: boolean) => (
      <AbExperiments enabled={enabled}>
        <UiVariants>
          <Probe />
        </UiVariants>
      </AbExperiments>
    );
    window.localStorage.setItem('ab.ui-log-agent-look', 'darker-20');
    window.localStorage.setItem('ab.ui-log-surface', 'flat');
    const { unmount } = render(page(false));
    expect(screen.getByTestId('look')).toHaveTextContent('current/current');
    unmount();
    render(page(true));
    expect(screen.getByTestId('look')).toHaveTextContent('darker-20/flat');
    await user.click(screen.getByRole('button', { name: 'Darker 35%' }));
    expect(screen.getByTestId('look')).toHaveTextContent('darker-35/flat');
    await user.click(screen.getByRole('button', { name: 'Flat, darker 4%' }));
    expect(screen.getByTestId('look')).toHaveTextContent('darker-35/flat-darker');
    expect(window.localStorage.getItem('ab.ui-log-agent-look')).toBe('darker-35');
    expect(window.localStorage.getItem('ab.ui-log-surface')).toBe('flat-darker');
  });

  it('the log surface question is the second one, defaults to Current, and the old hex looks are gone', () => {
    expect(Object.keys(UI_QUESTIONS)[1]).toBe('logSurface');
    expect(UI_QUESTIONS.logSurface.initial).toBe('current');
    expect(Object.keys(UI_QUESTIONS.logSurface.options)).toEqual([...LOG_SURFACES]);
    expect(CSS).not.toContain('data-log-look');
    expect(CSS).not.toMatch(/--am-log-agent-/);
  });
});

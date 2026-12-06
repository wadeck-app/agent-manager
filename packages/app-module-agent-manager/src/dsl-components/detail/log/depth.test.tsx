import { AbExperiments } from '@wadeck-app/dsl-ui';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import fs from 'node:fs';
import path from 'node:path';
import { Bot } from 'lucide-react';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_UI_VARIANTS, DEPTH_STEPS, UI_QUESTIONS, UiVariants, UiVariantsContext, depthStepPercent, type DepthStepVariant } from '../deps.js';
import { ChatMessage } from './ChatMessage.js';
import { CHAT_LAYOUTS } from './chatLayouts.js';
import type { RowModel } from './rowModel.js';

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute('style');
  delete document.documentElement.dataset.amDepth;
});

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
const STEPS = DEPTH_STEPS.filter((value) => value !== 'current');
const PERCENTS = STEPS.map((value) => depthStepPercent(value)!);
const LEVELS = [0, 1, 2, 3];

// The rules as written in styles/agents.css: the number of a level, the mix of the level background and the factor of the muted text.
function levelNumber(attr: number): number {
  const found = CSS.match(new RegExp(`\\[data-depth='${attr}'\\] \\{\\s*--am-depth: (\\d+);`));
  if (found === null) {
    throw new Error(`styles/agents.css has no [data-depth='${attr}'] { --am-depth: N; } rule.`);
  }
  return Number(found[1]);
}

function checkLevelMix(): void {
  if (!CSS.includes('--am-depth-bg: color-mix(in srgb, black calc(var(--am-depth) * var(--am-depth-step)), var(--color-surface));')) {
    throw new Error('styles/agents.css no longer sets --am-depth-bg: color-mix(in srgb, black calc(var(--am-depth) * var(--am-depth-step)), var(--color-surface)); this test reads that formula.');
  }
}

function mutedFactor(): number {
  const found = CSS.match(/min\(100%, calc\(var\(--am-depth, 1\) \* var\(--am-depth-step\) \* ([\d.]+)\)\)/);
  if (found === null) {
    throw new Error('styles/agents.css has no muted text rule min(100%, calc(var(--am-depth, 1) * var(--am-depth-step) * K)).');
  }
  return Number(found[1]);
}

// The background of a level: level 0 is the surface (the top nav of the shell), level N is the surface mixed N x step % with black.
function levelBg(level: number, step: number, surface: Rgb): Rgb {
  checkLevelMix();
  return mix(BLACK, level * step, surface);
}

describe('the A/B question of the depth step', () => {
  it('is the first question, defaults to Current and lists Current then the six steps', () => {
    expect(Object.keys(UI_QUESTIONS)[0]).toBe('depthStep');
    expect(UI_QUESTIONS.depthStep.initial).toBe('current');
    expect(DEFAULT_UI_VARIANTS.depthStep).toBe('current');
    expect(Object.keys(UI_QUESTIONS.depthStep.options)).toEqual([...DEPTH_STEPS]);
    expect(DEPTH_STEPS.map((value) => depthStepPercent(value))).toEqual([undefined, 4, 6, 8, 10, 12, 14]);
    expect(Object.values(UI_QUESTIONS.depthStep.options).map((option) => option.label)).toEqual(['Current', 'Step 4%', 'Step 6%', 'Step 8%', 'Step 10%', 'Step 12%', 'Step 14%']);
  });

  it('the old questions, tokens and attributes are gone', () => {
    expect(Object.keys(UI_QUESTIONS)).not.toContain('logAgentLook');
    expect(Object.keys(UI_QUESTIONS)).not.toContain('logSurface');
    for (const old of ['data-agent-look', 'data-log-surface', 'am-log-surface', 'data-log-look']) {
      expect(CSS).not.toContain(old);
    }
  });

  it('without a choice, nothing is on a level (the module is unchanged)', () => {
    render(<UiVariantsContext.Provider value={DEFAULT_UI_VARIANTS}>{message('assistant')}</UiVariantsContext.Provider>);
    expect(card('assistant')).not.toHaveAttribute('data-depth');
  });

  it.each(STEPS)('%s puts the agent card on level 3 and the user card on no level', (step: DepthStepVariant) => {
    render(
      <UiVariantsContext.Provider value={{ ...DEFAULT_UI_VARIANTS, depthStep: step }}>
        {message('assistant')}
        {message('user')}
      </UiVariantsContext.Provider>,
    );
    expect(card('assistant')).toHaveAttribute('data-depth', '3');
    expect(card('user')).not.toHaveAttribute('data-depth');
  });

  it('the CSS gives levels 1, 2 and 3 their number and mixes black into the theme surface', () => {
    expect([1, 2, 3].map(levelNumber)).toEqual([1, 2, 3]);
    checkLevelMix();
  });

  it.each(['light', 'dark'] as const)('%s: levels are ordered and exactly one step apart, for every step', (theme) => {
    const surface = themeTokens()[theme].surface!;
    for (const step of PERCENTS) {
      const bgs = LEVELS.map((level) => levelBg(level, step, surface));
      for (let at = 1; at < bgs.length; at += 1) {
        expect(luminance(bgs[at]!), `${theme} ${step}% level ${at} is deeper than level ${at - 1}`).toBeLessThan(luminance(bgs[at - 1]!));
        // The same delta between two consecutive levels: every channel falls by step% of the surface each time.
        bgs[at]!.forEach((channel, index) => expect(bgs[at - 1]![index]! - channel, `${theme} ${step}% level ${at} channel ${index}`).toBeCloseTo(surface[index]! * (step / 100), 6));
      }
    }
  });

  it('dark keeps the slate hue on every level', () => {
    const surface = themeTokens().dark.surface!;
    for (const step of PERCENTS) {
      for (const level of LEVELS) {
        const bg = levelBg(level, step, surface);
        expect(bg[2], `dark ${step}% level ${level}`).toBeGreaterThan(bg[0]!);
      }
    }
  });

  it.each(['light', 'dark'] as const)('%s: text and muted text keep AA on every level of every step', (theme) => {
    const tokens = themeTokens()[theme];
    const factor = mutedFactor();
    for (const step of PERCENTS) {
      for (const level of [1, 2, 3]) {
        const bg = levelBg(level, step, tokens.surface!);
        // The muted text rule applies in the light theme only, from the darkening of the level (styles/agents.css).
        const share = theme === 'light' ? Math.min(100, level * step * factor) : 0;
        const muted = mix(tokens.content!, share, tokens.muted!);
        expect(ratio(tokens.content!, bg), `${theme} ${step}% level ${level} text`).toBeGreaterThanOrEqual(4.5);
        expect(ratio(muted, bg), `${theme} ${step}% level ${level} muted`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('the dock option chosen sets the step on the document; the dock off or the unmount clears it', async () => {
    const user = userEvent.setup();
    const Probe = () => <UiVariantsContext.Consumer>{(values) => <span data-testid="step">{values.depthStep}</span>}</UiVariantsContext.Consumer>;
    const page = (enabled: boolean) => (
      <AbExperiments enabled={enabled}>
        <UiVariants>
          <Probe />
        </UiVariants>
      </AbExperiments>
    );
    window.localStorage.setItem('ab.ui-depth-step', 'step-6');
    const off = render(page(false));
    expect(screen.getByTestId('step')).toHaveTextContent('current');
    expect(document.documentElement.style.getPropertyValue('--am-depth-step')).toBe('');
    off.unmount();
    const on = render(page(true));
    expect(screen.getByTestId('step')).toHaveTextContent('step-6');
    expect(document.documentElement.style.getPropertyValue('--am-depth-step')).toBe('6%');
    expect(document.documentElement.dataset.amDepth).toBe('6');
    await user.click(screen.getByRole('button', { name: 'Step 12%' }));
    expect(document.documentElement.style.getPropertyValue('--am-depth-step')).toBe('12%');
    expect(window.localStorage.getItem('ab.ui-depth-step')).toBe('step-12');
    await user.click(screen.getByRole('button', { name: 'Current' }));
    expect(document.documentElement.style.getPropertyValue('--am-depth-step')).toBe('');
    expect(document.documentElement.dataset.amDepth).toBeUndefined();
    on.unmount();
  });
});

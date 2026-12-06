import { render } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { Bot } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { ChatMessage } from './ChatMessage.js';
import { CHAT_LAYOUTS } from './chatLayouts.js';
import type { RowModel } from './rowModel.js';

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
// The levels of the page: 0 top nav of the shell, 1 second row and list, 2 log and search, 3 agent messages, 4 a code block inside an agent message.
const LEVELS = [0, 1, 2, 3, 4];

function fail(what: string): never {
  throw new Error(`styles/agents.css ${what}; this test reads it.`);
}

/** The step of the module, read from the stylesheet: the fallback of `var(--surface-step, N%)` on the module scope. */
function step(): number {
  const found = CSS.match(/\.agents-scope \{\s*--am-depth-step: var\(--surface-step, (\d+)%\);/);
  return found === null ? fail('no longer sets `.agents-scope { --am-depth-step: var(--surface-step, N%); }`') : Number(found[1]);
}

/** The formulas of the stylesheet are the ones this test computes. */
function checkRecipe(): void {
  for (const formula of [
    '--am-depth-bg: color-mix(in srgb, black calc(var(--am-depth) * var(--am-depth-step)), var(--color-surface));',
    '--am-code-level: calc(var(--am-depth, 0) + 1);',
    'background-color: color-mix(in srgb, black calc(var(--am-code-level) * var(--am-depth-step)), var(--color-surface));',
  ]) {
    if (!CSS.includes(formula)) {
      fail(`no longer contains \`${formula}\``);
    }
  }
}

function mutedFactor(): number {
  const found = CSS.match(/min\(100%, calc\(var\(--am-depth, 1\) \* var\(--am-depth-step\) \* ([\d.]+)\)\)/);
  const code = CSS.match(/min\(100%, calc\(var\(--am-code-level\) \* var\(--am-depth-step\) \* ([\d.]+)\)\)/);
  if (found === null || code === null || found[1] !== code[1]) {
    return fail('has no muted text rule min(100%, calc(LEVEL * var(--am-depth-step) * K)) with the same K for the levels and for the code blocks');
  }
  return Number(found[1]);
}

// The background of a level: level 0 is the surface (the top nav of the shell), level N is the surface mixed N x step % with black.
const levelBg = (level: number, surface: Rgb): Rgb => mix(BLACK, level * step(), surface);

describe('the depth system (settled: step 8%, static levels)', () => {
  it('the step is 8% and is read through the --surface-step variable of the shell, with no dock and no document attribute left', () => {
    expect(step()).toBe(8);
    checkRecipe();
    for (const gone of ['data-am-depth', 'Depth step', 'UiVariants']) {
      expect(CSS, gone).not.toContain(gone);
    }
    for (const old of ['data-agent-look', 'data-log-surface', 'am-log-surface', 'data-log-look']) {
      expect(CSS).not.toContain(old);
    }
  });

  it('the CSS gives levels 1, 2 and 3 their number', () => {
    for (const level of [1, 2, 3]) {
      expect(CSS).toMatch(new RegExp(`\\[data-depth='${level}'\\] \\{\\s*--am-depth: ${level};`));
    }
  });

  it('the second row of the shell is level 1 while it holds the toolbar of the page, without any attribute set from outside', () => {
    expect(CSS).toMatch(/\nhtml \.top-shell-bar:has\(\[data-toolbar\]\) \{\s*--am-depth-step: var\(--surface-step, 8%\);\s*background-color: color-mix\(in srgb, black var\(--am-depth-step\), var\(--color-surface\)\);/);
  });

  it('the agent card is on level 3 through a static attribute and the user card on none', () => {
    render(
      <>
        <ChatMessage model={model('assistant')} layout={CHAT_LAYOUTS.rule} body={<span>hello</span>} now={0} ring="" />
        <ChatMessage model={model('user')} layout={CHAT_LAYOUTS.rule} body={<span>hello</span>} now={0} ring="" />
      </>,
    );
    expect(card('assistant')).toHaveAttribute('data-depth', '3');
    expect(card('user')).not.toHaveAttribute('data-depth');
  });

  it.each(['light', 'dark'] as const)('%s: levels 0 to 4 are ordered and exactly one step apart', (theme) => {
    const surface = themeTokens()[theme].surface!;
    const bgs = LEVELS.map((level) => levelBg(level, surface));
    for (let at = 1; at < bgs.length; at += 1) {
      expect(luminance(bgs[at]!), `${theme} level ${at} is deeper than level ${at - 1}`).toBeLessThan(luminance(bgs[at - 1]!));
      // The same delta between two consecutive levels: every channel falls by step% of the surface each time.
      bgs[at]!.forEach((channel, index) => expect(bgs[at - 1]![index]! - channel, `${theme} level ${at} channel ${index}`).toBeCloseTo(surface[index]! * (step() / 100), 6));
    }
  });

  it('dark keeps the slate hue on every level', () => {
    const surface = themeTokens().dark.surface!;
    for (const level of LEVELS) {
      const bg = levelBg(level, surface);
      expect(bg[2], `dark level ${level}`).toBeGreaterThan(bg[0]!);
    }
  });

  it.each(['light', 'dark'] as const)('%s: text and muted text keep 4.5:1 on every level, code blocks (level 4 in an agent message) included', (theme) => {
    const tokens = themeTokens()[theme];
    const factor = mutedFactor();
    for (const level of [1, 2, 3, 4]) {
      const bg = levelBg(level, tokens.surface!);
      // The muted text rule applies in the light theme only, from the darkening of the level (styles/agents.css).
      const share = theme === 'light' ? Math.min(100, level * step() * factor) : 0;
      const muted = mix(tokens.content!, share, tokens.muted!);
      expect(ratio(tokens.content!, bg), `${theme} level ${level} text`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(muted, bg), `${theme} level ${level} muted`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

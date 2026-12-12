// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import postcss, { type AtRule, type Container, type Rule } from 'postcss';
import { afterAll, describe, expect, it } from 'vitest';
import { buildCss } from './build-css.js';
import { SRC_DIR } from './paths.js';
import { DENSITY_SCALE, LOG_REPOINT, SCALE_VARIABLES, scaleCss } from '../../commons/densityScale.js';
import { scopeVariables } from '../../commons/scopeVars.js';

/**
 * The shell loads the stylesheet of every module, each a full Tailwind build: an unscoped `.hidden{display:none}` of a later module beats our
 * `@media{.lg\:flex{display:flex}}`. build-css.ts scopes every utility under `.agents-scope` (specificity 0,2,0), and ui/Scope.tsx puts the class on every root.
 */
const SCOPE = '.agents-scope';
/** The deliberate rules outside the scope: the portaled library row menu and the portaled library popovers (styles/agents.css says why). Only a panel that holds one of our marks matches them. */
const PORTAL_MENU = "[data-radix-popper-content-wrapper] [data-testid='context-menu-content']:has([data-am-menu])";
const PORTAL_POPOVER = "[data-radix-popper-content-wrapper] [data-testid='popover-content']:has([data-am-popover])";
/** The one deliberate rule of the depth styling (styles/agents.css) that starts outside the scope: the second row is the page header of the shell, which holds our toolbar (`:has([data-toolbar])`). It is gated by the toolbar marker (`data-toolbar`), which only this module's page draws. */
const DEPTH_PREFIXES = ['html .top-shell-bar:has([data-toolbar])'];

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agents-css-'));
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

/** Every style rule of the sheet with its at-rule ancestry, keyframe steps excluded (their selectors are `from`, `50%`). */
function rules(root: Container): { rule: Rule; at: string[] }[] {
  const found: { rule: Rule; at: string[] }[] = [];
  const walk = (node: Container, at: string[]): void => {
    node.each((child) => {
      if (child.type === 'rule') {
        found.push({ rule: child, at });
      } else if (child.type === 'atrule') {
        const atRule = child as AtRule;
        if (!/keyframes$/i.test(atRule.name)) {
          walk(atRule, [...at, `@${atRule.name} ${atRule.params}`]);
        }
      }
    });
  };
  walk(root, []);
  return found;
}

describe('the module stylesheet', () => {
  const outfile = path.join(tmp, 'style.css');
  const parsed = (async () => {
    await buildCss(outfile);
    return postcss.parse(fs.readFileSync(outfile, 'utf8'));
  })();

  it('has every rule under the scope selector (descendants of the wrapper), except the deliberate portal and depth rules', async () => {
    const all = rules(await parsed);
    expect(all.length).toBeGreaterThan(100);
    const unscoped = all.flatMap(({ rule }) => rule.selectors).filter((selector) => !selector.startsWith(`${SCOPE} `) &&!selector.startsWith(PORTAL_MENU) && !selector.startsWith(PORTAL_POPOVER) && !DEPTH_PREFIXES.some((prefix) => selector.startsWith(prefix)));
    expect(unscoped, 'rules outside the scope leak into the other modules (and lose to theirs); see build-css.ts').toEqual([]);
  });

  it('the type steps read the density variables (the variables themselves are set inline on the wrapper: see the next tests)', async () => {
    const css = (await parsed).toString();
    expect(css).toMatch(/\.agents-scope \.text-sm\s*\{\s*font-size: var\(--am-fs-sm\)/);
    expect(css).toMatch(/\.agents-scope \.text-am-mono\s*\{\s*font-size: var\(--am-fs-mono\)/);
  });

  it('the stylesheet no longer holds the density scale, the log steps, the row tints or the wrapper rule (they are inline data)', () => {
    const source = fs.readFileSync(path.join(import.meta.dirname, '..', 'styles', 'agents.css'), 'utf8');
    expect(source).not.toMatch(/--am-(fs|lh|icon|dot|hit|row|aside|log-max|herdr|muted-tint)/);
    expect(source).not.toContain('data-density');
  });

  it('defines the type and icon scale per density, none of them below 12 px (page and log)', () => {
    for (const density of ['s', 'm', 'ml', 'l'] as const) {
      const vars = scopeVariables(density);
      const sizes = Object.entries(vars).filter(([name]) => /^--am-(log-)?fs-/.test(name));
      // Four page steps (xs, sm, base, mono), three log steps: a table that loses a step fails here.
      expect(sizes.length, density).toBe(7);
      for (const [name, value] of sizes) {
        expect(Number.parseFloat(value), `${density} ${name}`).toBeGreaterThanOrEqual(12);
      }
      for (const [name, value] of Object.entries(vars).filter(([key]) => /^--am-(icon|icon-sm|dot|hit)$/.test(key))) {
        expect(Number.parseFloat(value), `${density} ${name}`).toBeGreaterThan(0);
      }
    }
  });

  it('holds exactly the sizes of commons/densityScale.ts (the source of the popover hints) for every density, and the exact values the stylesheet used to hold', () => {
    for (const density of ['s', 'm', 'ml', 'l'] as const) {
      const found = Object.fromEntries(Object.entries(scopeVariables(density)).filter(([name]) => /^--am-(fs|lh|icon|dot|hit|row|aside|log-max)/.test(name)));
      const expected = Object.fromEntries(Object.entries(DENSITY_SCALE[density]).map(([key, value]) => [SCALE_VARIABLES[key as keyof typeof SCALE_VARIABLES], scaleCss(key, value)]));
      expect(found, density).toEqual(expected);
    }
    // The literals of the old `.agents-scope[data-density=...]` rules: a typo in the table fails here.
    expect(scopeVariables('s')).toMatchObject({ '--am-fs-xs': '12px', '--am-lh-xs': '16px', '--am-fs-sm': '14px', '--am-lh-sm': '20px', '--am-fs-base': '16px', '--am-lh-base': '24px', '--am-fs-mono': '13px', '--am-lh-mono': '19px', '--am-lh-log': '1.5', '--am-icon': '18px', '--am-icon-sm': '14px', '--am-dot': '8px', '--am-hit': '32px', '--am-row': '44px', '--am-aside': '300px', '--am-log-max': '1100px' });
    expect(scopeVariables('m')).toMatchObject({ '--am-fs-xs': '13px', '--am-lh-xs': '18px', '--am-fs-sm': '15px', '--am-lh-sm': '22px', '--am-fs-base': '16px', '--am-lh-base': '24px', '--am-fs-mono': '14px', '--am-lh-mono': '21px', '--am-lh-log': '1.55', '--am-icon': '20px', '--am-icon-sm': '16px', '--am-dot': '10px', '--am-hit': '36px', '--am-row': '52px', '--am-aside': '340px', '--am-log-max': '1152px' });
    expect(scopeVariables('ml')).toMatchObject({ '--am-fs-xs': '13px', '--am-lh-xs': '19px', '--am-fs-sm': '16px', '--am-lh-sm': '23px', '--am-fs-base': '17px', '--am-lh-base': '25px', '--am-fs-mono': '15px', '--am-lh-mono': '22px', '--am-lh-log': '1.55', '--am-icon': '22px', '--am-icon-sm': '17px', '--am-dot': '11px', '--am-hit': '38px', '--am-row': '56px', '--am-aside': '400px', '--am-log-max': '1260px' });
    expect(scopeVariables('l')).toMatchObject({ '--am-fs-xs': '14px', '--am-lh-xs': '20px', '--am-fs-sm': '17px', '--am-lh-sm': '25px', '--am-fs-base': '18px', '--am-lh-base': '27px', '--am-fs-mono': '16px', '--am-lh-mono': '24px', '--am-lh-log': '1.6', '--am-icon': '24px', '--am-icon-sm': '18px', '--am-dot': '12px', '--am-hit': '40px', '--am-row': '60px', '--am-aside': '460px', '--am-log-max': '1400px' });
  });

  it('holds the log type steps per density, one step below the page, and the scroller re-points every page step at them', () => {
    const logSteps = { s: ['12px', '17px', '12px', '19px', '12px', '18px', '1.6'], m: ['12px', '18px', '13px', '21px', '13px', '20px', '1.6'], ml: ['12px', '18px', '14px', '22px', '14px', '21px', '1.6'], l: ['13px', '19px', '15px', '24px', '15px', '23px', '1.6'] };
    const names = ['fs-xs', 'lh-xs', 'fs-sm', 'lh-sm', 'fs-mono', 'lh-mono', 'lh-log'];
    for (const density of ['s', 'm', 'ml', 'l'] as const) {
      expect(names.map((name) => scopeVariables(density)[`--am-log-${name}`]), density).toEqual(logSteps[density]);
    }
    expect(LOG_REPOINT).toEqual(Object.fromEntries(names.map((name) => [`--am-${name}`, `var(--am-log-${name})`])));
  });

  it('holds the row tints and the muted tint of the old stylesheet, whatever the density', () => {
    for (const density of ['s', 'm', 'ml', 'l'] as const) {
      expect(scopeVariables(density)).toMatchObject({
        '--am-herdr-needs-bg': 'color-mix(in srgb, var(--color-hue-red-text, #b91c1c) 20%, transparent)',
        '--am-herdr-unseen-bg': 'color-mix(in srgb, var(--color-primary, #2563eb) 12%, transparent)',
        '--am-herdr-flag-bg': 'var(--color-hue-orange-bg)',
        '--am-herdr-needs-ring': 'var(--color-hue-red-text)',
        '--am-herdr-flag-ring': 'var(--color-hue-orange-text)',
        '--am-herdr-unseen-ring': 'var(--color-primary)',
        '--am-herdr-active-edge': '#d4a017',
        '--am-herdr-active-bg': 'linear-gradient(90deg, rgb(212 160 23 / 0.30), rgb(212 160 23 / 0.02))',
        '--am-muted-tint': 'color-mix(in srgb, var(--color-muted) 78%, var(--color-content))',
      });
    }
  });

  it('keeps the responsive override inside the scope, so it beats another module .hidden', async () => {
    const all = rules(await parsed);
    const hidden = all.find(({ rule, at }) => at.length === 0 && rule.selector === `${SCOPE} .hidden`);
    const lgFlex = all.find(({ rule, at }) => rule.selector === `${SCOPE} .lg\\:flex` && at.some((a) => a.includes('min-width: 1024px')));
    expect(hidden, 'the scoped .hidden rule is missing').toBeDefined();
    expect(lgFlex, 'the scoped lg:flex rule is missing').toBeDefined();
  });

  it('keeps the dark variant working (the .dark ancestor is outside the scope, so it must stay a condition on the element)', async () => {
    const dark = rules(await parsed).filter(({ rule }) => rule.selector.includes('.dark *'));
    expect(dark.length).toBeGreaterThan(0);
    expect(dark.every(({ rule }) => /^\.agents-scope \.[^ ]+:is\(\.dark \*\)$/.test(rule.selector))).toBe(true);
  });

  it('has no rule on the bare scope wrapper: display: contents, the font and the variables are inline (dsl-forks/ScopeFork.test.tsx asserts them on the rendered wrapper)', async () => {
    expect(rules(await parsed).filter(({ rule }) => rule.selectors.includes(SCOPE) || rule.selectors.some((selector) => selector.startsWith(`${SCOPE}[`)))).toEqual([]);
  });

  it('emits no .container component', async () => {
    expect(rules(await parsed).some(({ rule }) => rule.selector.includes('container'))).toBe(false);
  });
});

describe('portals', () => {
  function sources(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory() ? sources(full) : /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
    });
  }

  it('every createPortal call wraps its content in <Scope> (a portal renders outside the scoped root)', () => {
    const offenders = sources(SRC_DIR).filter((file) => {
      const text = fs.readFileSync(file, 'utf8');
      return /createPortal\(/.test(text) && !/createPortal\(\s*<Scope>/.test(text);
    });
    expect(offenders).toEqual([]);
  });
});

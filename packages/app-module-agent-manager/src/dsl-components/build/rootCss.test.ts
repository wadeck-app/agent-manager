// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import postcss, { type AtRule, type Container, type Rule } from 'postcss';
import { afterAll, describe, expect, it } from 'vitest';
import { buildCss } from './build-css.js';
import { DENSITY_SCALE, LOG_REPOINT, SCALE_VARIABLES, scaleCss } from '@/commons/densityScale.js';
import { DEFAULT_DENSITY, densityVariables, staticVariables } from '@/commons/amVars.js';

/**
 * The module has no CSS scope: the shell layers the sheet of every module, so the stylesheet holds plain utilities. What the old wrapper carried (the density scale, the row tints,
 * the muted tints, the log family) lives at `:root` (generated in front of styles/agents.css by build-css.ts); the chosen density is set on the document element by ui/useDensityVars.ts.
 */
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

  it('has no scope: no `.agents-scope` and no important utility', async () => {
    const root = await parsed;
    const all = rules(root);
    expect(all.length).toBeGreaterThan(100);
    expect(root.toString()).not.toContain('agents-scope');
    expect(all.filter(({ rule }) => rule.selector.startsWith('.hidden')).length).toBeGreaterThan(0);
    const important: string[] = [];
    root.walkDecls((decl) => {
      if (decl.important) {
        important.push(`${(decl.parent as Rule).selector} { ${decl.prop} }`);
      }
    });
    // Only a utility a source asks for with a `!` (dsl-ui's SegmentedControl uses `first:!rounded-l`) may be important: a rule of the sheet that is, without a `!` in its class, would be a forced one (Tailwind `important`).
    expect(important.filter((found) => !found.includes('\\!'))).toEqual([]);
  });

  it('sets only `--am-` custom properties on `:root` (the one global rule of the sheet), the static ones and the default density', async () => {
    const root = await parsed;
    const rootRules = rules(root).filter(({ rule }) => rule.selector === ':root');
    expect(rootRules).toHaveLength(1);
    const declared: Record<string, string> = {};
    (rootRules[0] as { rule: Rule }).rule.each((node) => {
      if (node.type === 'decl') {
        declared[node.prop] = node.value;
      }
    });
    expect(Object.keys(declared).every((name) => name.startsWith('--am-'))).toBe(true);
    expect(declared).toEqual({ ...staticVariables(), ...densityVariables(DEFAULT_DENSITY) });
  });

  it('the type steps read the density variables', async () => {
    const css = (await parsed).toString();
    expect(css).toMatch(/\.text-am-sm\s*\{\s*font-size: var\(--am-fs-sm\)/);
    expect(css).toMatch(/\.text-am-mono\s*\{\s*font-size: var\(--am-fs-mono\)/);
  });

  it('keeps the responsive variants and the dark variant as plain utilities', async () => {
    const all = rules(await parsed);
    expect(all.find(({ rule, at }) => at.length === 0 && rule.selector === '.hidden'), 'the .hidden rule is missing').toBeDefined();
    // A responsive class of the module's own sources (ListLayoutPanelFork); dsl-ui is not scanned.
    expect(all.find(({ rule, at }) => rule.selector === '.sm\\:w-80' && at.some((a) => a.includes('min-width: 640px'))), 'the sm:w-80 rule is missing').toBeDefined();
    const dark = all.filter(({ rule }) => rule.selector.includes('.dark *'));
    expect(dark.length).toBeGreaterThan(0);
    expect(dark.every(({ rule }) => /^\.[^ ]+:is\(\.dark \*\)$/.test(rule.selector))).toBe(true);
  });

  it('declares the Geist @font-face and the font-am utility, and overrides no standard font utility', async () => {
    const root = await parsed;
    const faces: string[] = [];
    root.walkAtRules('font-face', (face) => {
      face.walkDecls('font-family', (decl) => {
        faces.push(decl.value);
      });
    });
    expect(faces).toContain("'AM Geist'");
    const family = rules(root).find(({ rule }) => rule.selector === '.font-am');
    expect(family, 'the .font-am rule is missing').toBeDefined();
    const declared = (family as { rule: Rule }).rule.nodes.filter((node) => node.type === 'decl') as unknown as { prop: string; value: string }[];
    expect(declared).toEqual([expect.objectContaining({ prop: 'font-family', value: expect.stringMatching(/^'AM Geist', ui-sans-serif/) })]);
    // Tailwind's own families stay the dsl-ui ones (the module sheet is global): font-sans is not emitted, font-mono keeps the Tailwind stack.
    expect(rules(root).filter(({ rule }) => /^\.font-(sans|serif)$/.test(rule.selector))).toEqual([]);
    const mono = rules(root).find(({ rule }) => rule.selector === '.font-mono');
    expect((mono as { rule: Rule }).rule.toString()).toContain('ui-monospace, SFMono-Regular');
  });

  it('emits no .container component', async () => {
    expect(rules(await parsed).some(({ rule }) => rule.selector.includes('container'))).toBe(false);
  });

  it('the hand-written stylesheet holds no variable of the scale: they come from commons/amVars.ts', () => {
    const source = fs.readFileSync(path.join(import.meta.dirname, '..', 'styles', 'agents.css'), 'utf8');
    expect(source).not.toMatch(/--am-(fs|lh|icon|dot|hit|row|aside|log-max|herdr|muted-tint)/);
    expect(source).not.toContain('data-density');
  });
});

describe('the density variables', () => {
  it('define the type and icon scale per density, none of them below 12 px (page and log)', () => {
    for (const density of ['s', 'm', 'ml', 'l'] as const) {
      const vars = densityVariables(density);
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

  it('hold exactly the sizes of commons/densityScale.ts (the source of the popover hints) for every density, and the literals of the old stylesheet', () => {
    for (const density of ['s', 'm', 'ml', 'l'] as const) {
      const found = Object.fromEntries(Object.entries(densityVariables(density)).filter(([name]) => /^--am-(fs|lh|icon|dot|hit|row|aside|log-max)/.test(name)));
      const expected = Object.fromEntries(Object.entries(DENSITY_SCALE[density]).map(([key, value]) => [SCALE_VARIABLES[key as keyof typeof SCALE_VARIABLES], scaleCss(key, value)]));
      expect(found, density).toEqual(expected);
    }
    // A typo in the table fails here.
    expect(densityVariables('s')).toMatchObject({ '--am-fs-xs': '12px', '--am-lh-xs': '16px', '--am-fs-sm': '14px', '--am-lh-sm': '20px', '--am-fs-base': '16px', '--am-lh-base': '24px', '--am-fs-mono': '13px', '--am-lh-mono': '19px', '--am-lh-log': '1.5', '--am-icon': '18px', '--am-icon-sm': '14px', '--am-dot': '8px', '--am-hit': '32px', '--am-row': '44px', '--am-aside': '300px', '--am-log-max': '1100px' });
    expect(densityVariables('m')).toMatchObject({ '--am-fs-xs': '13px', '--am-lh-xs': '18px', '--am-fs-sm': '15px', '--am-lh-sm': '22px', '--am-fs-base': '16px', '--am-lh-base': '24px', '--am-fs-mono': '14px', '--am-lh-mono': '21px', '--am-lh-log': '1.55', '--am-icon': '20px', '--am-icon-sm': '16px', '--am-dot': '10px', '--am-hit': '36px', '--am-row': '52px', '--am-aside': '340px', '--am-log-max': '1152px' });
    expect(densityVariables('ml')).toMatchObject({ '--am-fs-xs': '13px', '--am-lh-xs': '19px', '--am-fs-sm': '16px', '--am-lh-sm': '23px', '--am-fs-base': '17px', '--am-lh-base': '25px', '--am-fs-mono': '15px', '--am-lh-mono': '22px', '--am-lh-log': '1.55', '--am-icon': '22px', '--am-icon-sm': '17px', '--am-dot': '11px', '--am-hit': '38px', '--am-row': '56px', '--am-aside': '400px', '--am-log-max': '1260px' });
    expect(densityVariables('l')).toMatchObject({ '--am-fs-xs': '14px', '--am-lh-xs': '20px', '--am-fs-sm': '17px', '--am-lh-sm': '25px', '--am-fs-base': '18px', '--am-lh-base': '27px', '--am-fs-mono': '16px', '--am-lh-mono': '24px', '--am-lh-log': '1.6', '--am-icon': '24px', '--am-icon-sm': '18px', '--am-dot': '12px', '--am-hit': '40px', '--am-row': '60px', '--am-aside': '460px', '--am-log-max': '1400px' });
  });

  it('hold the log type steps per density, one step below the page, and the scroller re-points every page step at them', () => {
    const logSteps = { s: ['12px', '17px', '12px', '19px', '12px', '18px', '1.6'], m: ['12px', '18px', '13px', '21px', '13px', '20px', '1.6'], ml: ['12px', '18px', '14px', '22px', '14px', '21px', '1.6'], l: ['13px', '19px', '15px', '24px', '15px', '23px', '1.6'] };
    const names = ['fs-xs', 'lh-xs', 'fs-sm', 'lh-sm', 'fs-mono', 'lh-mono', 'lh-log'];
    for (const density of ['s', 'm', 'ml', 'l'] as const) {
      expect(names.map((name) => densityVariables(density)[`--am-log-${name}`]), density).toEqual(logSteps[density]);
    }
    expect(LOG_REPOINT).toEqual(Object.fromEntries(names.map((name) => [`--am-${name}`, `var(--am-log-${name})`])));
  });

  it('keep the row tints and the muted tints out of the density variables and out of `:root`', () => {
    for (const density of ['s', 'm', 'ml', 'l'] as const) {
      expect(Object.keys(densityVariables(density)).some((name) => /herdr|muted/.test(name))).toBe(false);
    }
    // The tints and muted mixes reference theme tokens: a var() in a custom property resolves where it is declared, so none may sit at `:root`.
    expect(Object.keys(staticVariables()).some((name) => /herdr|muted/.test(name))).toBe(false);
  });
});

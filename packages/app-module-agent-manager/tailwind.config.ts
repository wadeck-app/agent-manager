import type { Config } from 'tailwindcss';
// @ts-expect-error - plain JS preset shipped by dsl-ui, no type declarations
import dslUiPreset, { dslUiContent } from '@wadeck-app/dsl-ui/tailwind-preset';

/**
 * Tailwind config of the module's stylesheet (scripts/build-css.ts sets the content globs to absolute paths).
 * The preset owns the colour mapping (semantic tokens, hue tokens) and the dark-mode selector.
 *
 * The type and icon scale of the page is driven by CSS variables (defaults at `:root` from the stylesheet build, the chosen density set on the document element by
 * ui/useDensityVars.ts), so the user's S / M / L setting resizes everything with no class change: `text-am-xs`, `text-am-sm` and `text-am-base` (module-owned utilities: Tailwind's own text-xs/sm/base stay the standard dsl-ui sizes, the module sheet is global) read
 * the variables, and the tokens below name the roles that have no Tailwind step.
 */
export default {
  presets: [dslUiPreset],
  content: [
    './src/**/*.{ts,tsx}',
    // Required: Tailwind reads `content` from the top-level config only, so the preset cannot contribute scan paths.
    ...(dslUiContent as string[]),
  ],
  theme: {
    extend: {
      colors: {
        // Muted text on a tinted surface (chips, selected row, red card): the muted token mixed toward the content colour. Written in full (no custom property): it resolves at the
        // element, so a themed subtree and a portal get their own muted and content tokens.
        'muted-tint': 'color-mix(in srgb, var(--color-muted) 78%, var(--color-content))',
      },
      fontFamily: {
        // The page font (Geist, the Herdr panel font, settled 2026-11-25), a class on the root element of each page component. The faces are in styles/agents.css; a dsl-ui portal (dialog, popover) is outside the page and keeps the theme font.
        am: ["'AM Geist', ui-sans-serif, system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"],
      },
      fontSize: {
        // Secondary text, timestamps, counts (never below 12 px).
        'am-xs': ['var(--am-fs-xs)', { lineHeight: 'var(--am-lh-xs)' }],
        // Row titles, log prose, buttons.
        'am-sm': ['var(--am-fs-sm)', { lineHeight: 'var(--am-lh-sm)' }],
        // Titles and the reply box (16 px or more: no zoom on touch screens).
        'am-base': ['var(--am-fs-base)', { lineHeight: 'var(--am-lh-base)' }],
        // Tool lines and tool output (monospace).
        'am-mono': ['var(--am-fs-mono)', { lineHeight: 'var(--am-lh-mono)' }],
      },
      lineHeight: {
        // Reading line height of the log prose.
        'am-log': 'var(--am-lh-log)',
      },
      keyframes: {
        // A ring that spreads from the row and fades: where the call is (the static ring stays after it, and with reduced motion only that remains).
        'am-pulse': {
          '0%': { boxShadow: '0 0 0 0 var(--color-primary)' },
          '70%': { boxShadow: '0 0 0 12px transparent' },
          '100%': { boxShadow: '0 0 0 0 transparent' },
        },
      },
      animation: { 'am-pulse': 'am-pulse 1.1s ease-out 3' },
      spacing: {
        // Icon of a row (state), icon next to text, a comfortable hit target, the height of one list row.
        'am-icon': 'var(--am-icon)',
        'am-icon-sm': 'var(--am-icon-sm)',
        'am-dot': 'var(--am-dot)',
        'am-hit': 'var(--am-hit)',
        'am-row': 'var(--am-row)',
        // The sub-agent panel grows with the text.
        'am-aside': 'var(--am-aside)',
      },
      maxWidth: {
        // Comfortable measure of prose (about 100 characters).
        'am-prose': 'min(92%, 104ch)',
        // The column of the log rows on a very wide pane: a time stays within reach of its label (1152 px at M, up to 1400 px at L).
        'am-log': 'var(--am-log-max)',
      },
    },
  },
  plugins: [],
} satisfies Config;

import { getErrorMessage } from '../errorText.js';

/*
 * The marks of the log scrollbar: which kinds of entry get a mark and in which colour. Saved in this browser (localStorage), like the other view options
 * (logic/list/rowLook.ts). A stored value that is not valid is NEVER replaced silently: the field takes its default, the settings popup says so (`problems`) and the
 * console gets one warning. The colours are the hue tokens of the theme (legible in light and dark); the classes are written in full.
 */

/** The kinds of mark, in priority order (highest first): where marks merge, the colour is the one of the first kind present. */
export const MARK_KINDS = ['user', 'reply', 'error', 'compaction'] as const;
export type MarkKind = (typeof MARK_KINDS)[number];

export const MARK_COLORS = ['accent', 'red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple'] as const;
export type MarkColor = (typeof MARK_COLORS)[number];

/** `bar`: the class of the tick and of the dot of the tooltip; `swatch`: the CSS colour of the ColorPicker swatch (the same token). */
export const MARK_LOOK: Record<MarkColor, { label: string; bar: string; swatch: string }> = {
  accent: { label: 'Theme accent', bar: 'bg-primary', swatch: 'var(--color-primary)' },
  red: { label: 'Red', bar: 'bg-hue-red', swatch: 'var(--color-hue-red-text)' },
  orange: { label: 'Orange', bar: 'bg-hue-orange', swatch: 'var(--color-hue-orange-text)' },
  yellow: { label: 'Yellow', bar: 'bg-hue-yellow', swatch: 'var(--color-hue-yellow-text)' },
  green: { label: 'Green', bar: 'bg-hue-green', swatch: 'var(--color-hue-green-text)' },
  cyan: { label: 'Cyan', bar: 'bg-hue-cyan', swatch: 'var(--color-hue-cyan-text)' },
  blue: { label: 'Blue', bar: 'bg-hue-blue', swatch: 'var(--color-hue-blue-text)' },
  purple: { label: 'Purple', bar: 'bg-hue-purple', swatch: 'var(--color-hue-purple-text)' },
};

/** `plural`: the setting row and the count line of a merged mark; `single`: the label of the tooltip row of one mark. */
export const MARK_NAME: Record<MarkKind, { plural: string; single: string }> = {
  user: { plural: 'Your messages', single: 'Your message' },
  reply: { plural: 'Agent replies', single: 'Agent reply' },
  error: { plural: 'Errors', single: 'Error' },
  compaction: { plural: 'Compactions', single: 'Compaction' },
};

export interface MarkPref {
  show: boolean;
  color: MarkColor;
}
export type MarkPrefs = Record<MarkKind, MarkPref>;

/** Your messages and the errors: what the scrollbar is for; the dense kinds (replies) and the rare ones (compactions) are opt-in. */
export const DEFAULT_MARK_PREFS: MarkPrefs = {
  user: { show: true, color: 'accent' },
  reply: { show: false, color: 'purple' },
  error: { show: true, color: 'red' },
  compaction: { show: false, color: 'yellow' },
};

export const LOG_MARKS_STORAGE_KEY = 'agent-manager.log-marks.v1';

export interface ParsedMarkPrefs {
  prefs: MarkPrefs;
  /** What was not valid in the stored text (one sentence per field); empty when everything was valid or nothing was stored. */
  problems: string[];
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Reads the prefs from the stored JSON text (null: nothing stored). A field that is not valid takes its default AND is listed in `problems`. */
export function parseMarkPrefs(text: string | null): ParsedMarkPrefs {
  if (text === null) {
    return { prefs: DEFAULT_MARK_PREFS, problems: [] };
  }
  let stored: unknown;
  try {
    stored = JSON.parse(text);
  } catch (error) {
    return { prefs: DEFAULT_MARK_PREFS, problems: [`the stored text is not JSON (${getErrorMessage(error)})`] };
  }
  if (!isObject(stored)) {
    return { prefs: DEFAULT_MARK_PREFS, problems: ['the stored value is not an object'] };
  }
  const problems: string[] = [];
  const prefs = { ...DEFAULT_MARK_PREFS };
  for (const kind of MARK_KINDS) {
    const value = stored[kind];
    if (value === undefined) {
      continue;
    }
    if (!isObject(value)) {
      problems.push(`"${kind}" is ${JSON.stringify(value)}, expected an object with show and color`);
      continue;
    }
    const { show, color } = value;
    const fallback = DEFAULT_MARK_PREFS[kind];
    let nextShow = fallback.show;
    let nextColor = fallback.color;
    if (show !== undefined) {
      if (typeof show === 'boolean') {
        nextShow = show;
      } else {
        problems.push(`"${kind}.show" is ${JSON.stringify(show)}, expected true or false`);
      }
    }
    if (color !== undefined) {
      const known = MARK_COLORS.find((candidate) => candidate === color);
      if (known === undefined) {
        problems.push(`"${kind}.color" is ${JSON.stringify(color)}, expected one of ${MARK_COLORS.join(', ')}`);
      } else {
        nextColor = known;
      }
    }
    prefs[kind] = { show: nextShow, color: nextColor };
  }
  for (const key of Object.keys(stored)) {
    if (!MARK_KINDS.some((kind) => kind === key)) {
      problems.push(`"${key}" is not a kind of mark`);
    }
  }
  return { prefs, problems };
}

/** The saved prefs and what was wrong in them. A storage that throws (private mode) is a problem too, never "nothing saved" without a word. */
export function readMarkPrefs(): ParsedMarkPrefs {
  try {
    return parseMarkPrefs(window.localStorage.getItem(LOG_MARKS_STORAGE_KEY));
  } catch (error) {
    return { prefs: DEFAULT_MARK_PREFS, problems: [`the browser storage cannot be read (${getErrorMessage(error)})`] };
  }
}

/** The sentence of the notice for the problems of the stored prefs. */
export function markProblemText(problems: readonly string[]): string {
  return `The saved scrollbar marks (key ${LOG_MARKS_STORAGE_KEY} of this browser) have invalid values: ${problems.join('; ')}. The default was used for them. Change a mark setting to save valid ones over them, or use Reset.`;
}

/** Stores the prefs. Returns undefined when saved, else the sentence to show: the choice applies until the page reloads. */
export function saveMarkPrefs(prefs: MarkPrefs): string | undefined {
  try {
    window.localStorage.setItem(LOG_MARKS_STORAGE_KEY, JSON.stringify(prefs));
    return undefined;
  } catch (error) {
    return `The scrollbar marks could not be saved (${getErrorMessage(error)}). They apply until you reload the page, then they go back to the defaults. Allow site data for this page in the browser, or free its storage, then change the setting again.`;
  }
}

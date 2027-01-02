import { getErrorMessage } from '../errorText.js';
import {
  ACTIVE_BACKGROUNDS,
  HIGHLIGHT_COLORS,
  STATE_HUES,
  type ActiveBackground,
  type HighlightColor,
  type RowLook,
  type StateHue,
  type StateTint,
} from '#commons/rowLookVars.js';

/*
 * The look of the state of a row of the agents list (the Herdr "colors" menu, the keys keep the names of the Herdr WAgents mod): the background of the rows that
 * need you, are flagged or have the blue dot; how the open row stands out; a bold open name and a dimmed idle name. One look for every list mode. The defaults are
 * the look the page had before these settings existed. Saved in this browser (localStorage), like the other view options (logic/list/viewOptions.ts), but a stored
 * value that is not valid is NEVER replaced silently: the field takes its default and the page says so (`problems`).
 */

/** The look of the page before the settings existed: red, orange and blue backgrounds, a gold outline and a gold gradient strong on the left, a plain name. */
export const DEFAULT_ROW_LOOK: RowLook = {
  needs: 'red',
  flag: 'orange',
  unread: 'accent',
  focusBg: 'gradient',
  focusBar: false,
  focusOutline: true,
  focusColor: 'gold',
  gradientColor: 'gold',
  boldActive: false,
  dimIdle: false,
};

export const ROW_LOOK_STORAGE_KEY = 'agent-manager.rowLook';

export const HUE_LABEL: Record<StateHue | HighlightColor, string> = {
  red: 'Red',
  orange: 'Orange',
  yellow: 'Yellow',
  green: 'Green',
  cyan: 'Cyan',
  blue: 'Blue',
  purple: 'Purple',
  accent: 'Theme accent',
  gold: 'Gold',
};

export const ACTIVE_BACKGROUND_LABEL: Record<ActiveBackground, string> = {
  none: 'No background',
  fill: 'Fill',
  gradient: 'Gradient, strong on the left',
  'gradient-rtl': 'Gradient, strong on the right',
};

/** A quiet agent: idle, not the open row, not marked unread. Its name is the one `dimIdle` dims. */
export function isQuietRow(session: { state: string; unread: boolean }, selected: boolean): boolean {
  return session.state === 'idle' && !selected && !session.unread;
}

/**
 * The weight and the color classes of the name of a row, by the row look, the same in every list. `base` is the weight every name has: `regular` (the one-line rows,
 * `font-normal`) or `strong` (the folder of the two-part labels of Groups, Inbox and the flat Tree, `font-semibold`). `boldActive` raises the open row one step
 * (`font-semibold`, `font-bold`); `dimIdle` greys a quiet agent (`text-muted-tint`, a mix of the muted and content tokens that keeps 4.5:1 on the surface).
 * Classes written in full.
 */
export function nameClasses(look: RowLook, selected: boolean, quiet: boolean, base: 'regular' | 'strong'): string {
  const bold = selected && look.boldActive;
  const weight = base === 'regular' ? (bold ? 'font-semibold' : 'font-normal') : bold ? 'font-bold' : 'font-semibold';
  return `${weight} ${quiet && look.dimIdle ? 'text-muted-tint' : 'text-content'}`;
}

function pickOf<T extends string>(key: string, value: unknown, allowed: readonly T[], fallback: T, problems: string[]): T {
  if (value === undefined) {
    return fallback;
  }
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) {
    return value as T;
  }
  problems.push(`"${key}" is ${JSON.stringify(value)}, expected one of ${allowed.join(', ')}`);
  return fallback;
}

function flagOf(key: string, value: unknown, fallback: boolean, problems: string[]): boolean {
  if (value === undefined) {
    return fallback;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  problems.push(`"${key}" is ${JSON.stringify(value)}, expected true or false`);
  return fallback;
}

export interface ParsedRowLook {
  look: RowLook;
  /** What was not valid in the stored text (one sentence per field); empty when everything was valid or nothing was stored. */
  problems: string[];
}

/** Reads the look from the stored JSON text (null: nothing stored, the defaults). A field that is not valid takes its default AND is listed in `problems`. */
export function parseRowLook(text: string | null): ParsedRowLook {
  if (text === null) {
    return { look: DEFAULT_ROW_LOOK, problems: [] };
  }
  let stored: unknown;
  try {
    stored = JSON.parse(text);
  } catch (error) {
    return { look: DEFAULT_ROW_LOOK, problems: [`the stored text is not JSON (${getErrorMessage(error)})`] };
  }
  if (stored === null || typeof stored !== 'object' || Array.isArray(stored)) {
    return { look: DEFAULT_ROW_LOOK, problems: ['the stored value is not an object'] };
  }
  const data = Object.fromEntries(Object.entries(stored));
  const problems: string[] = [];
  const tints: readonly StateTint[] = [...STATE_HUES, 'off'];
  const look: RowLook = {
    needs: pickOf('needs', data['needs'], tints, DEFAULT_ROW_LOOK.needs, problems),
    flag: pickOf('flag', data['flag'], tints, DEFAULT_ROW_LOOK.flag, problems),
    unread: pickOf('unread', data['unread'], tints, DEFAULT_ROW_LOOK.unread, problems),
    focusBg: pickOf('focusBg', data['focusBg'], ACTIVE_BACKGROUNDS, DEFAULT_ROW_LOOK.focusBg, problems),
    focusBar: flagOf('focusBar', data['focusBar'], DEFAULT_ROW_LOOK.focusBar, problems),
    focusOutline: flagOf('focusOutline', data['focusOutline'], DEFAULT_ROW_LOOK.focusOutline, problems),
    focusColor: pickOf('focusColor', data['focusColor'], HIGHLIGHT_COLORS, DEFAULT_ROW_LOOK.focusColor, problems),
    gradientColor: pickOf('gradientColor', data['gradientColor'], HIGHLIGHT_COLORS, DEFAULT_ROW_LOOK.gradientColor, problems),
    boldActive: flagOf('boldActive', data['boldActive'], DEFAULT_ROW_LOOK.boldActive, problems),
    dimIdle: flagOf('dimIdle', data['dimIdle'], DEFAULT_ROW_LOOK.dimIdle, problems),
  };
  for (const key of Object.keys(data)) {
    if (!(key in DEFAULT_ROW_LOOK)) {
      problems.push(`"${key}" is not a row look setting`);
    }
  }
  return { look, problems };
}

/** The saved look and what was wrong in it. A storage that throws (private mode) is a problem too, never "nothing saved" without a word. */
export function readRowLook(): ParsedRowLook {
  try {
    return parseRowLook(window.localStorage.getItem(ROW_LOOK_STORAGE_KEY));
  } catch (error) {
    return { look: DEFAULT_ROW_LOOK, problems: [`the browser storage cannot be read (${getErrorMessage(error)})`] };
  }
}

/** The sentence of the notice for the problems of a stored look. */
export function rowLookProblemText(problems: readonly string[]): string {
  return `The saved row look (key ${ROW_LOOK_STORAGE_KEY} of this browser) has invalid values: ${problems.join('; ')}. The default was used for them. Change any setting in the list menu (Rows section) to save a valid look over it, or use Reset there.`;
}

/** Stores the look. Returns undefined when saved, else the sentence to show: the choice applies until the page reloads. */
export function saveRowLook(look: RowLook): string | undefined {
  try {
    window.localStorage.setItem(ROW_LOOK_STORAGE_KEY, JSON.stringify(look));
    return undefined;
  } catch (error) {
    return `The row look could not be saved (${getErrorMessage(error)}). It applies until you reload the page, then it goes back to the defaults. Allow site data for this page in the browser, or free its storage, then change the setting again.`;
  }
}

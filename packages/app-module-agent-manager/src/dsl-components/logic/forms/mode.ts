import { getErrorMessage } from '../errorText.js';
import { DEFAULT_MODE, isMode, MODE_LABEL, MODES, type ModeId } from '#dsl-components/shared.js';

export const MODE_STORAGE_KEY = 'agent-manager.mode';

export interface SavedMode {
  /** The saved mode, undefined when nothing valid is saved (the default shows). */
  mode: ModeId | undefined;
  /** A sentence when the storage cannot be read or holds a value that is not a mode; empty otherwise (nothing saved is not a problem). */
  problem: string;
}

/** The mode saved by the user. A storage that throws (private mode) or a stored value that is not a mode gives no mode AND a problem the page says (never silent). */
export function readSavedMode(): SavedMode {
  let saved: string | null;
  try {
    saved = window.localStorage.getItem(MODE_STORAGE_KEY);
  } catch (error) {
    return { mode: undefined, problem: `The browser storage cannot be read (${getErrorMessage(error)}), so the saved listing mode is unknown: ${MODE_LABEL[DEFAULT_MODE]} is shown. Allow site data for this page in the browser.` };
  }
  if (saved === null) {
    return { mode: undefined, problem: '' };
  }
  return isMode(saved)
    ? { mode: saved, problem: '' }
    : { mode: undefined, problem: `The saved listing mode (key ${MODE_STORAGE_KEY} of this browser) is ${JSON.stringify(saved)}, expected one of ${MODES.join(', ')}. ${MODE_LABEL[DEFAULT_MODE]} is shown. Pick a mode in the toolbar to save a valid one over it.` };
}

/** Saves the mode. Returns '' when saved, else the sentence to show: the mode applies until the page is reloaded. */
export function saveMode(mode: ModeId): string {
  try {
    window.localStorage.setItem(MODE_STORAGE_KEY, mode);
    return '';
  } catch (error) {
    return `The listing mode could not be saved (${getErrorMessage(error)}). It applies until you reload the page, then ${MODE_LABEL[DEFAULT_MODE]} is shown again. Allow site data for this page in the browser, or free its storage, then pick the mode again.`;
  }
}

export interface ResolvedMode {
  mode: ModeId;
  /** Set when the URL asked for a mode that does not exist: the page shows it (never a silent fallback). */
  note: string;
}

/**
 * The mode to show. The URL parameter wins (a shared link), then the saved choice, then the default (Tree). A URL value that is not a mode falls back to the
 * default AND says so: the saved choice is not used then, because the URL is what the user (or a link) just asked for.
 */
export function resolveMode(param: string | null, saved: ModeId | undefined): ResolvedMode {
  if (param === null || param === '') {
    return { mode: saved ?? DEFAULT_MODE, note: '' };
  }
  if (isMode(param)) {
    return { mode: param, note: '' };
  }
  return { mode: DEFAULT_MODE, note: `The address asks for the mode '${param}', which does not exist. Showing ${MODE_LABEL[DEFAULT_MODE]}. Modes: ${MODES.join(', ')}.` };
}

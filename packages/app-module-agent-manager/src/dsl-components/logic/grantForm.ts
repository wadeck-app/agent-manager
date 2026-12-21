import { GRANT_MODES, MAX_CATEGORIES_PER_GRANT, MAX_RATIONALE_CHARS } from '../shared.js';
import type { BatchGrantResult, GrantModeDto, RuleCategoryDto } from '../shared.js';

/*
 * The pure parts of the Add bypass dialog (threat-model T-23): the choices, the sentences, the checks the server repeats.
 */

export interface ModeChoice {
  value: GrantModeDto;
  label: string;
  /** What the choice means, for the tooltip. */
  meaning: string;
}

const MODE_TEXT: Record<GrantModeDto, { label: string; meaning: string }> = {
  once: { label: 'once', meaning: 'One use: the bypass is gone after the guardrail was lifted once.' },
  '10m': { label: '10 min', meaning: 'Every matching call of the session for 10 minutes.' },
  '30m': { label: '30 min', meaning: 'Every matching call of the session for 30 minutes.' },
  '4h': { label: '4 h', meaning: 'Every matching call of the session for 4 hours.' },
};

/** The four durations the plugin accepts, the safest first. */
export const MODE_CHOICES: readonly ModeChoice[] = GRANT_MODES.map((value) => ({ value, ...MODE_TEXT[value] }));

/** "once", "10 min", "30 min", "4 h". */
export function modeWords(mode: GrantModeDto): string {
  return MODE_TEXT[mode].label;
}

export function decisionWords(decision: RuleCategoryDto['decision']): string {
  return decision === 'deny' ? 'denied' : decision === 'ask' ? 'asks' : 'allowed';
}

export function sourceWords(source: RuleCategoryDto['source']): string {
  return source;
}

/** The categories a bypass can lift, in the plugin's order. */
export function addableCategories(rules: readonly RuleCategoryDto[]): RuleCategoryDto[] {
  return rules.filter((rule) => rule.bypassable);
}

/** The categories in alphabetical order (case ignored, numbers by value), the list both Add bypass dialogs offer; the input is not touched. */
export function sortCategories<T extends { name: string }>(rules: readonly T[]): T[] {
  return [...rules].sort((left, right) => left.name.localeCompare(right.name, 'en', { sensitivity: 'base', numeric: true }) || (left.name < right.name ? -1 : left.name > right.name ? 1 : 0));
}

/** The options of the category select: the name and what the guardrail does now. */
export function categoryOptions(rules: readonly RuleCategoryDto[]): { value: string; label: string }[] {
  return rules.map((rule) => ({ value: rule.name, label: `${rule.name}: ${decisionWords(rule.decision)} (${sourceWords(rule.source)})` }));
}

/** What the plugin journal keeps when the person gives no reason: the server insists on a non-empty one, so the page says where the bypass came from. */
export const DEFAULT_RATIONALE = 'Added from the agent-manager web page';

/** The rationale to send: the typed one, else the default. */
export function rationaleOf(text: string): string {
  return text.trim() === '' ? DEFAULT_RATIONALE : text.trim();
}

/** The checks of the server (backend/guardrailsAddRoutes.ts) on a typed reason, which is optional: '' when the text is fine or empty, else the sentence to show. */
export function rationaleProblem(text: string): string {
  if (text.trim() === '') {
    return '';
  }
  const length = [...text].length;
  if (length > MAX_RATIONALE_CHARS) {
    return `The reason has ${length} characters, the limit is ${MAX_RATIONALE_CHARS}.`;
  }
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code === 0x0a || code === 0x0d || code === 0x2028 || code === 0x2029) {
      return 'The reason must be on one line: remove the line breaks.';
    }
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) {
      return 'The reason has a control character: remove it.';
    }
  }
  return '';
}

/** The categories as one list in a sentence: "rm, kill". */
export const categoriesText = (categories: readonly string[]): string => categories.join(', ');

/** The sentence the user confirms: what is lifted (EVERY chosen category), for how long, for which session and folder. */
export function confirmLine(categories: readonly string[], mode: GrantModeDto, sessionName: string, folder: string): string {
  const who = sessionName.trim() === '' ? 'this session' : sessionName.trim();
  return `Allow ${categoriesText(categories)} ${mode === 'once' ? '' : 'for '}${modeWords(mode)} in ${who} (${folder})`;
}

/** The most categories one request may grant (the server's cap): shared with the field, which stops offering more. */
export const MAX_CATEGORIES = MAX_CATEGORIES_PER_GRANT;

/** The selection with `name` added (at the end) or, when it is already there, removed. Adding beyond `max` changes nothing: the field says why. */
export function toggleCategory(selected: readonly string[], name: string, max: number = MAX_CATEGORIES): string[] {
  if (selected.includes(name)) {
    return selected.filter((item) => item !== name);
  }
  return selected.length >= max ? [...selected] : [...selected, name];
}

/** The chosen categories that the plugin still offers (the offer changes when the folder or the selection of sessions does), in the order chosen. */
export function stillOffered(selected: readonly string[], offered: readonly { name: string }[]): string[] {
  return selected.filter((name) => offered.some((rule) => rule.name === name));
}

/** The most used categories, one click away in both Add bypass dialogs: a fixed list in a fixed order (no ranking, nothing jumps around). */
export const QUICK_CATEGORIES: readonly string[] = ['git-commit-push', 'rm', 'kill'];

/** What a quick category lifts when its name alone does not say it; shown once the category is chosen, next to the sentence that is confirmed. */
const QUICK_COVERS: Readonly<Record<string, string>> = {
  'git-commit-push': 'git-commit-push covers git commit and git push.',
};

/** The quick categories the plugin offers (the ones it does not offer are left out), in the fixed order. */
export function quickCategories(offered: readonly { name: string }[]): string[] {
  return QUICK_CATEGORIES.filter((name) => offered.some((rule) => rule.name === name));
}

/** The sentence about what a chosen category covers, '' when the name is enough. */
export function categoryCovers(name: string): string {
  return QUICK_COVERS[name] ?? '';
}

/** What went wrong for each category of ONE session's request, one line per category ("rm: <what happened and the fix>"); empty when every category was granted. */
export function grantProblemLines(results: readonly BatchGrantResult[]): string[] {
  return results.filter((result) => result.status !== 'granted').map((result) => `${result.category}: ${result.text}`);
}

/** The audit problems the server appended to a granted category ("Granted rm (once). The audit line could not be written..."): the part after the sentence of the grant. */
export function grantWarnings(results: readonly BatchGrantResult[]): string[] {
  return results
    .filter((result) => result.status === 'granted')
    .map((result) => result.text.replace(/^Granted [^(]*\([^)]*\)\.?\s*/, ''))
    .filter((text) => text !== '');
}

/** What the chosen categories cover, one sentence per category that needs it, '' when the names are enough. */
export function categoriesCover(names: readonly string[]): string {
  return names.map(categoryCovers).filter((text) => text !== '').join(' ');
}

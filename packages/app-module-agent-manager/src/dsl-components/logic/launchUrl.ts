import type { UrlParamService } from '@wadeck-app/dsl-ui';
import type { OwnedHostKind } from '../shared.js';
import { HOST_CHOICES, knows, MODEL_OPTIONS, PERMISSION_MODE_OPTIONS, type ChoiceOption, type LaunchPrefs } from './launchForm.js';

/** The address parameters of the New session dialog: `new=1` opens it, the others carry what it holds (short and stable: a link survives a release). */
export const LAUNCH_PARAM = { open: 'new', host: 'host', folder: 'folder', model: 'model', permission: 'perm', name: 'name' } as const;

const FIELD_PARAMS = [LAUNCH_PARAM.host, LAUNCH_PARAM.folder, LAUNCH_PARAM.model, LAUNCH_PARAM.permission, LAUNCH_PARAM.name];

/** The word of each host in the address (not the internal id: `stream-json` is not a thing a user types). */
const HOST_WORD: Record<OwnedHostKind, string> = { 'stream-json': 'web', hc: 'terminal', bg: 'bg' };
const HOST_WORDS = Object.values(HOST_WORD);

export interface LaunchUrlState {
  prefs: LaunchPrefs;
  cwd: string;
  name: string;
}

export interface ReadLaunchUrl extends LaunchUrlState {
  /** What the address holds that cannot be used, one sentence each (the value that is used instead is named); empty when every parameter is valid or absent. */
  problems: string[];
}

function offered(options: readonly ChoiceOption[]): string {
  return options.map((option) => (option.value === '' ? '(empty: Claude Code decides)' : option.value)).join(', ');
}

/**
 * The dialog state the address describes, over `base` (the remembered choices, or the defaults): a parameter that is present and valid wins, a parameter that is
 * absent leaves `base`, a parameter that is present and not valid leaves `base` TOO and is said in `problems` (never replaced in silence). `model=` and `perm=`
 * with an empty value are valid: they mean "Claude Code decides".
 */
export function readLaunchUrl(get: (key: string) => string | null, base: LaunchPrefs): ReadLaunchUrl {
  const problems: string[] = [];
  const prefs: LaunchPrefs = { ...base };
  const open = get(LAUNCH_PARAM.open);
  if (open !== null && open !== '1') {
    problems.push(`The address holds ${LAUNCH_PARAM.open}=${open}: only ${LAUNCH_PARAM.open}=1 opens this dialog (it is open anyway).`);
  }
  const host = get(LAUNCH_PARAM.host);
  if (host !== null) {
    const found = (Object.keys(HOST_WORD) as OwnedHostKind[]).find((kind) => HOST_WORD[kind] === host);
    if (found === undefined) {
      problems.push(`The address holds ${LAUNCH_PARAM.host}=${host}, which is not a way to run (${HOST_WORDS.join(', ')}): ${HOST_CHOICES.find((choice) => choice.id === base.hostKind)?.label ?? base.hostKind} is used.`);
    } else {
      prefs.hostKind = found;
    }
  }
  const choice = (param: string, options: readonly ChoiceOption[], label: string, apply: (value: string) => void, current: string): void => {
    const value = get(param);
    if (value === null) {
      return;
    }
    if (knows(options, value)) {
      apply(value);
    } else if (options.some((option) => option.value === value)) {
      // A risky option (YOLO) is never taken from a link: a click on a shared address must not lift the asking.
      problems.push(`The address holds ${param}=${value}, which lifts a protection, so a link cannot select it: choose it in the dialog yourself. ${current === '' ? 'The default' : current} is used.`);
    } else {
      problems.push(`The address holds ${param}=${value}, which is not a ${label} offered here (${offered(options)}): ${current === '' ? 'the default' : current} is used.`);
    }
  };
  choice(LAUNCH_PARAM.model, MODEL_OPTIONS, 'model', (value) => (prefs.model = value), base.model);
  choice(LAUNCH_PARAM.permission, PERMISSION_MODE_OPTIONS, 'permission mode', (value) => (prefs.permissionMode = value), base.permissionMode);
  return { prefs, cwd: get(LAUNCH_PARAM.folder) ?? '', name: get(LAUNCH_PARAM.name) ?? '', problems };
}

/** The parameters that describe the state: `new`, `host`, `model` and `perm` always (an empty model or perm is "Claude Code decides"), `folder` and `name` only when not empty. */
export function launchUrlParams(state: LaunchUrlState): Record<string, string> {
  return {
    [LAUNCH_PARAM.open]: '1',
    [LAUNCH_PARAM.host]: HOST_WORD[state.prefs.hostKind],
    [LAUNCH_PARAM.model]: state.prefs.model,
    [LAUNCH_PARAM.permission]: state.prefs.permissionMode,
    ...(state.cwd === '' ? {} : { [LAUNCH_PARAM.folder]: state.cwd }),
    ...(state.name === '' ? {} : { [LAUNCH_PARAM.name]: state.name }),
  };
}

/** Writes the state into the address: only what differs (a keystroke writes one parameter), the empty `folder` and `name` removed, other parameters of the page untouched. */
export function syncLaunchUrl(service: UrlParamService, state: LaunchUrlState): void {
  const wanted = launchUrlParams(state);
  const stale = FIELD_PARAMS.filter((key) => !(key in wanted) && service.get(key) !== null);
  const changed = Object.entries(wanted).filter(([key, value]) => service.get(key) !== value);
  if (changed.length === 0 && stale.length === 0) {
    return;
  }
  // One update that sets `new` (always wanted) and removes the stale keys, then the other changed values (the host merges successive writes of the same tick).
  service.set(LAUNCH_PARAM.open, '1', { replace: true, remove: stale });
  for (const [key, value] of changed) {
    if (key !== LAUNCH_PARAM.open) {
      service.set(key, value, { replace: true });
    }
  }
}

/** Closes the dialog in the address: every parameter of the dialog goes (the host cannot delete `new` itself: it stays empty, which means closed). */
export function closeLaunchUrl(service: UrlParamService): void {
  service.set(LAUNCH_PARAM.open, '', { replace: true, remove: FIELD_PARAMS });
}

/** True while the address says the dialog is open (`new` present and not empty). */
export function launchUrlOpen(value: string | null): boolean {
  return value !== null && value !== '';
}

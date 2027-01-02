import { MODEL_OPTIONS } from './launchForm.js';
import type { ChoiceOption } from './launchForm.js';

/** What GET /models gave: the older versions valid for the provider of the daemon (#190). Before the answer, or when it failed, only the static options exist. */
export type ModelsState =
  | { status: 'loading' }
  | { status: 'ready'; choices: readonly ChoiceOption[]; /** Why there are no older versions, '' when there are. */ note: string }
  | { status: 'failed'; text: string; /** The daemon is not running: the dialog has its Start button, the note carries no command. */ daemonDown?: true };

/** The options of the Model field: the static ones, then the older versions the daemon proved valid for the provider. */
export function modelOptionsFor(state: ModelsState): readonly ChoiceOption[] {
  return state.status === 'ready' ? [...MODEL_OPTIONS, ...state.choices] : MODEL_OPTIONS;
}

/** The sentence of the Model tooltip about the older versions: why there are none, '' while loading or when some are offered. */
export function modelNote(state: ModelsState): string {
  if (state.status === 'failed' && state.daemonDown === true) {
    return 'Older versions are checked once the daemon is running.';
  }
  if (state.status === 'failed') {
    return `Older versions were not checked against your provider: ${state.text}`;
  }
  return state.status === 'ready' ? state.note : '';
}

export const joinHint = (hint: string, note: string): string => [hint, note].filter((part) => part !== '').join(' ');

/** While GET /models loads, a model id that is not a static option (a remembered or addressed older version) is shown as pending, so the select does not blank it. */
export function pendingModelOptions(model: string, state: ModelsState): readonly ChoiceOption[] {
  return state.status === 'loading' && model !== '' && !MODEL_OPTIONS.some((option) => option.value === model) ? [...MODEL_OPTIONS, { value: model, label: `${model} (checking your provider...)` }] : MODEL_OPTIONS;
}

/**
 * Judges a model id that came from storage or the address once the provider answer is known. Loading, Default, a static option and an offered older version
 * are kept; anything else becomes Default WITH a sentence naming the id and why (never silently).
 */
export function settleModel(model: string, state: ModelsState): { model: string; note: string } {
  if (model === '' || state.status === 'loading' || modelOptionsFor(state).some((option) => option.value === model)) {
    return { model, note: '' };
  }
  const why = state.status === 'failed' ? modelNote(state) : state.note !== '' ? state.note : 'it is not among the older versions offered for your provider.';
  return { model: '', note: `The model ${model} was not kept: ${why} Default is used; pick a model in the list.` };
}

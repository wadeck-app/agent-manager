import { MODEL_OPTIONS } from './launchForm.js';
import type { ChoiceOption } from './launchForm.js';

/** What GET /models gave: the older versions valid for the provider of the daemon (#190). Before the answer, or when it failed, only the static options exist. */
export type ModelsState =
  | { status: 'loading' }
  | { status: 'ready'; choices: readonly ChoiceOption[]; /** Why there are no older versions, '' when there are. */ note: string }
  | { status: 'failed'; text: string };

/** The options of the Model field: the static ones, then the older versions the daemon proved valid for the provider. */
export function modelOptionsFor(state: ModelsState): readonly ChoiceOption[] {
  return state.status === 'ready' ? [...MODEL_OPTIONS, ...state.choices] : MODEL_OPTIONS;
}

/** The sentence of the Model tooltip about the older versions: why there are none, '' while loading or when some are offered. */
export function modelNote(state: ModelsState): string {
  if (state.status === 'failed') {
    return `Older versions were not checked against your provider: ${state.text}`;
  }
  return state.status === 'ready' ? state.note : '';
}

export const joinHint = (hint: string, note: string): string => [hint, note].filter((part) => part !== '').join(' ');

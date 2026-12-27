/** One block of the tool input shown to the user: the exact text the decision is made on. */
export interface InputBlock {
  label: string;
  text: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** A block longer than this (in lines or characters) is folded to 3 lines, with a visible button to open all of it. Nothing is cut: folding is a display state. */
export const FOLD_LINES = 3;
export const FOLD_CHARS = 240;

export function isLarge(text: string): boolean {
  return text.length > FOLD_CHARS || text.split('\n').length > FOLD_LINES;
}

/**
 * The tool input as blocks to read: a `command` (Bash) is shown as typed, and every other field as pretty JSON. The whole input is always shown, in full:
 * what the user allows is what the agent will run, so no field is dropped. Never HTML: the caller renders it as text.
 */
export function inputBlocks(input: unknown): InputBlock[] {
  if (isRecord(input)) {
    const { command, ...rest } = input;
    if (typeof command !== 'string') {
      return [{ label: 'Input', text: JSON.stringify(input, null, 2) }];
    }
    const blocks: InputBlock[] = [{ label: 'Command', text: command }];
    if (Object.keys(rest).length > 0) {
      blocks.push({ label: 'Other fields', text: JSON.stringify(rest, null, 2) });
    }
    return blocks;
  }
  if (typeof input === 'string') {
    return [{ label: 'Input', text: input }];
  }
  // A non-object, non-string input (null, a number, an array): JSON.stringify is exact for all of them; undefined is said, not hidden.
  return [{ label: 'Input', text: input === undefined ? '(the request carries no input)' : JSON.stringify(input, null, 2) }];
}

/** One option of an AskUserQuestion question. */
export interface AskOption {
  label: string;
  description: string;
}

/** One question of the AskUserQuestion tool. */
export interface AskQuestion {
  header: string;
  question: string;
  multiSelect: boolean;
  options: AskOption[];
}

/**
 * The questions of an AskUserQuestion input (`{ questions: [{ header, question, multiSelect, options: [{ label, description }] }] }`), or undefined when the input
 * does not have that shape: the caller then shows the input as JSON, whole. Nothing is guessed: a question without text makes the whole input unreadable.
 */
export function askQuestions(input: unknown): AskQuestion[] | undefined {
  if (!isRecord(input) || !Array.isArray(input['questions']) || input['questions'].length === 0) {
    return undefined;
  }
  const questions: AskQuestion[] = [];
  for (const raw of input['questions'] as unknown[]) {
    if (!isRecord(raw) || typeof raw['question'] !== 'string' || raw['question'] === '') {
      return undefined;
    }
    const options: AskOption[] = [];
    for (const option of Array.isArray(raw['options']) ? (raw['options'] as unknown[]) : []) {
      if (!isRecord(option) || typeof option['label'] !== 'string') {
        return undefined;
      }
      options.push({ label: option['label'], description: typeof option['description'] === 'string' ? option['description'] : '' });
    }
    questions.push({ header: typeof raw['header'] === 'string' ? raw['header'] : '', question: raw['question'], multiSelect: raw['multiSelect'] === true, options });
  }
  return questions;
}

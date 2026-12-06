/**
 * The design questions of the page that have no obvious best answer (UI audit, research/ui-audit.md): each is an A/B test of the dock (localStorage
 * `ab.<id>`), shown on the real page. The first option of every question is the recommended one and the default.
 */
export interface UiVariantOption {
  label: string;
  hint: string;
}

export interface UiQuestion<T extends string> {
  id: string;
  label: string;
  initial: T;
  options: Record<T, UiVariantOption>;
}

/**
 * The Tree rows and the group headers are settled (user decision 2026-11-26): the Herdr look, with no dock question. The two types stay because the lists still
 * branch on them (their dead branches go with the next pass of the lists, which another change owns); every value but the default is dead code.
 */
export const TREE_DENSITY = ['herdr-tinted', 'compact', 'herdr-name'] as const;
export type TreeDensityVariant = (typeof TREE_DENSITY)[number];

export const SWITCH_READINESS = ['hop', 'window', 'wheel', 'plug', 'pill'] as const;
export type SwitchReadinessVariant = (typeof SWITCH_READINESS)[number];

export const READINESS_PREVIEW = ['real', 'free', 'busy', 'unknown'] as const;
export type ReadinessPreviewValue = (typeof READINESS_PREVIEW)[number];

export const GROUP_HEADER = ['herdr', 'bar', 'pill'] as const;
export type GroupHeaderVariant = (typeof GROUP_HEADER)[number];

/**
 * The depth system of the page (decision D51): the regions of the Agents page are LEVELS of one surface, each level one step darker than the one above (top nav of the shell = level 0 = the
 * theme surface; the second row and the left list = 1; the log scroll area and the search field = 2; the agent messages = 3). `current` is today's look (no depth system); the other
 * options are the step, in percent of black mixed into the surface per level (styles/agents.css, `data-depth`, `--am-depth-step`).
 */
export const DEPTH_STEPS = ['current', 'step-4', 'step-6', 'step-8', 'step-10', 'step-12', 'step-14'] as const;
export type DepthStepVariant = (typeof DEPTH_STEPS)[number];

/** The step of an option in percent, or undefined for `current` (no depth system). */
export function depthStepPercent(step: DepthStepVariant): number | undefined {
  return step === 'current' ? undefined : Number(step.slice('step-'.length));
}

const EACH_LEVEL = ' Every level is one step deeper than the one above: top nav, then the second row and the list, then the log, then the agent messages (the search field is one level deeper than its row).';

export const UI_QUESTIONS = {
  depthStep: {
    id: 'ui-depth-step',
    label: 'Depth step',
    initial: 'current',
    options: {
      current: { label: 'Current', hint: 'As today: no depth system, each region keeps its own surface (the second row and the list differ, the log is the page surface).' },
      'step-4': { label: 'Step 4%', hint: 'Each level is the surface mixed 4% more with black than the level above (the log is 8% and the agent messages 12% darker than the top nav). Text keeps AA contrast in both themes.' + EACH_LEVEL },
      'step-6': { label: 'Step 6%', hint: 'Each level is the surface mixed 6% more with black than the level above (the log is 12% and the agent messages 18% darker than the top nav). Text keeps AA contrast in both themes.' + EACH_LEVEL },
      'step-8': { label: 'Step 8%', hint: 'Each level is the surface mixed 8% more with black than the level above (the log is 16% and the agent messages 24% darker than the top nav). Text keeps AA contrast in both themes.' + EACH_LEVEL },
      'step-10': { label: 'Step 10%', hint: 'Each level is the surface mixed 10% more with black than the level above (the log is 20% and the agent messages 30% darker than the top nav). Text keeps AA contrast in both themes.' + EACH_LEVEL },
      'step-12': { label: 'Step 12%', hint: 'Each level is the surface mixed 12% more with black than the level above (the log is 24% and the agent messages 36% darker than the top nav). Text keeps AA contrast in both themes.' + EACH_LEVEL },
      'step-14': { label: 'Step 14%', hint: 'Each level is the surface mixed 14% more with black than the level above (the log is 28% and the agent messages 42% darker than the top nav). Text keeps AA contrast in both themes.' + EACH_LEVEL },
    },
  },
  switchReadiness: {
    id: 'ui-switch-readiness',
    label: 'Hand-over icon',
    initial: 'window',
    options: {
      window: { label: 'A Destination window (default)', hint: 'The window of the host the session goes TO (a terminal prompt when it goes to the Terminal, a browser bar when it goes to the Web), with a small arrow leaving through its corner. Free: the arrow alone. Busy: the arrow is filled and takes an amber tone. Unknown: the arrow is dotted and paler. No text, no extra row, no banner; the tooltip lists what a hand-over interrupts. HOW TO SEE IT: select any agent in the list, then pick Free, Busy or Unknown in "Preview hand-over" (next row of this dock); it also works on an agent that is not started here.' },
      hop: { label: 'E Two slots', hint: 'Two host slots (Web on the left, Terminal on the right) and a dot, the session, with a small hop arc to the other slot. Free: the dot in an empty slot. Busy: the slot is solid with a hole. Unknown: a dotted ring in the slot. No text, no extra row, no banner; the tooltip lists what a hand-over interrupts. HOW TO SEE IT: select any agent in the list, then pick Free, Busy or Unknown in "Preview hand-over" (next row of this dock); it also works on an agent that is not started here.' },
      wheel: { label: 'B Steering wheel', hint: 'A steering wheel, the known picture of taking over the controls: the other host takes the wheel. Free: an empty wheel. Busy: a solid wheel. Unknown: the rim is dotted. No text, no extra row, no banner; the tooltip lists what a hand-over interrupts. HOW TO SEE IT: select any agent in the list, then pick Free, Busy or Unknown in "Preview hand-over" (next row of this dock); it also works on an agent that is not started here.' },
      plug: { label: 'C Plug', hint: 'A plug: the session plugs into the other host. Free: a hollow plug. Busy: the plug body is solid. Unknown: the plug body is dotted. No text, no extra row, no banner; the tooltip lists what a hand-over interrupts. HOW TO SEE IT: select any agent in the list, then pick Free, Busy or Unknown in "Preview hand-over" (next row of this dock); it also works on an agent that is not started here.' },
      pill: { label: 'D Two hosts', hint: 'A split pill with the two hosts (Web on the left, Terminal on the right): the host the session is in is solid, the other is outlined with a chevron. Free: a solid half. Busy: the solid half has a big hole. Unknown: the half is dotted instead of solid. No text, no extra row, no banner; the tooltip lists what a hand-over interrupts. HOW TO SEE IT: select any agent in the list, then pick Free, Busy or Unknown in "Preview hand-over" (next row of this dock); it also works on an agent that is not started here.' },
    },
  },
  readinessPreview: {
    id: 'ui-readiness-preview',
    label: 'Preview hand-over',
    initial: 'real',
    options: {
      real: { label: 'Real', hint: 'No preview: the header shows the real state of the agent, and the hand-over icon above only shows for an agent started here (Web or Terminal) in the state it really has.' },
      free: { label: 'Free', hint: 'Test helper of this dock. Select ANY agent in the list, then pick this: its header behaves as if the agent were free to hand over (nothing runs), in the look chosen above in Hand-over icon. The hand-over icon of an agent that is not started here is a preview: clicking it hands nothing over.' },
      busy: { label: 'Busy: 2 running', hint: 'Test helper of this dock. Select ANY agent in the list, then pick this: its header behaves as if two items were running (a turn and a tool), in the look chosen above in Hand-over icon. Nothing is handed over by clicking.' },
      unknown: { label: 'Unknown', hint: 'Test helper of this dock. Select ANY agent in the list, then pick this: its header behaves as if agent-manager could not tell what runs, in the look chosen above in Hand-over icon. Nothing is handed over by clicking.' },
    },
  },
} as const satisfies Record<string, UiQuestion<string>>;

export type UiQuestionKey = keyof typeof UI_QUESTIONS;
export type UiVariantValues = {
  depthStep: DepthStepVariant;
  /** Settled, not a dock question (see TREE_DENSITY). */
  treeDensity: TreeDensityVariant;
  switchReadiness: SwitchReadinessVariant;
  /** Settled, not a dock question (see TREE_DENSITY). */
  groupHeader: GroupHeaderVariant;
  readinessPreview: ReadinessPreviewValue;
};

/** What every question shows when no dock chose (and in a build without the dock). */
export const DEFAULT_UI_VARIANTS: UiVariantValues = {
  depthStep: UI_QUESTIONS.depthStep.initial,
  treeDensity: 'herdr-tinted',
  switchReadiness: UI_QUESTIONS.switchReadiness.initial,
  groupHeader: 'herdr',
  readinessPreview: UI_QUESTIONS.readinessPreview.initial,
};

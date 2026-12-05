import { useAbExperiments, useAbTest, useRegisterAbTests } from '@wadeck-app/dsl-ui';
import { createContext, useContext, type ReactNode } from 'react';
import { DEFAULT_UI_VARIANTS, UI_QUESTIONS, type UiQuestion, type UiVariantValues } from '../logic/uiVariants.js';

/** The current options. Exported for the tests, which force one option without the dock. */
export const UiVariantsContext = createContext<UiVariantValues>(DEFAULT_UI_VARIANTS);
const Values = UiVariantsContext;

/** One question of the dock: the options are the keys of the question (a table, so that a variant added to the type is a compile error here). */
function useQuestion<T extends string>(question: UiQuestion<T>) {
  return useAbTest<T>({ id: question.id, label: question.label, initial: question.initial, options: question.options as Record<T, { label: string; hint: string }> });
}

/**
 * Declares the design questions of the UI audit in the A/B dock (one bottom-centre switcher for all of them, dev server or `--ab-tests` only; the choice of each
 * is kept in localStorage `ab.<id>`) and gives their current values to the page below. Without this provider (a test, or a component used alone) every
 * question shows its recommended option.
 */
export function UiVariants({ children }: { children: ReactNode }) {
  const logAgentLook = useQuestion(UI_QUESTIONS.logAgentLook);
  const logSurface = useQuestion(UI_QUESTIONS.logSurface);
  const switchReadiness = useQuestion(UI_QUESTIONS.switchReadiness);
  const readinessPreview = useQuestion(UI_QUESTIONS.readinessPreview);
  useRegisterAbTests([logAgentLook, logSurface, switchReadiness, readinessPreview]);
  // The preview forces what the header says about an agent: it must never act when the dock is off (the choice stays in localStorage, the dock does not read it then).
  const dockOn = useAbExperiments()?.enabled === true;
  const values: UiVariantValues = {
    ...DEFAULT_UI_VARIANTS,
    // Like the preview: a colour chosen in the dock must not act once the dock is off.
    logAgentLook: dockOn ? logAgentLook.value : DEFAULT_UI_VARIANTS.logAgentLook,
    logSurface: dockOn ? logSurface.value : DEFAULT_UI_VARIANTS.logSurface,
    switchReadiness: switchReadiness.value,
    readinessPreview: dockOn ? readinessPreview.value : DEFAULT_UI_VARIANTS.readinessPreview,
  };
  return <Values.Provider value={values}>{children}</Values.Provider>;
}

/** The current option of one design question. */
export function useUiVariant<K extends keyof UiVariantValues>(key: K): UiVariantValues[K] {
  return useContext(Values)[key];
}

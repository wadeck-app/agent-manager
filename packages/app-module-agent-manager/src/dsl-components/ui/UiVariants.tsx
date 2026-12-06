import { useAbExperiments, useAbTest, useRegisterAbTests } from '@wadeck-app/dsl-ui';
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { DEFAULT_UI_VARIANTS, UI_QUESTIONS, depthStepPercent, type UiQuestion, type UiVariantValues } from '../logic/uiVariants.js';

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
  const depthStep = useQuestion(UI_QUESTIONS.depthStep);
  const switchReadiness = useQuestion(UI_QUESTIONS.switchReadiness);
  const readinessPreview = useQuestion(UI_QUESTIONS.readinessPreview);
  useRegisterAbTests([depthStep, switchReadiness, readinessPreview]);
  // The preview forces what the header says about an agent: it must never act when the dock is off (the choice stays in localStorage, the dock does not read it then).
  const dockOn = useAbExperiments()?.enabled === true;
  const values: UiVariantValues = {
    ...DEFAULT_UI_VARIANTS,
    // Like the preview: a step chosen in the dock must not act once the dock is off.
    depthStep: dockOn ? depthStep.value : DEFAULT_UI_VARIANTS.depthStep,
    switchReadiness: switchReadiness.value,
    readinessPreview: dockOn ? readinessPreview.value : DEFAULT_UI_VARIANTS.readinessPreview,
  };
  // The step is a variable of the document: the second row (the page header of the shell) is outside our scope and reads it too. Cleared for Current and when the dock is off.
  const percent = depthStepPercent(values.depthStep);
  useEffect(() => {
    if (percent === undefined) {
      return undefined;
    }
    const root = document.documentElement;
    root.style.setProperty('--am-depth-step', `${percent}%`);
    root.dataset.amDepth = String(percent);
    return () => {
      root.style.removeProperty('--am-depth-step');
      delete root.dataset.amDepth;
    };
  }, [percent]);
  return <Values.Provider value={values}>{children}</Values.Provider>;
}

/** The current option of one design question. */
export function useUiVariant<K extends keyof UiVariantValues>(key: K): UiVariantValues[K] {
  return useContext(Values)[key];
}

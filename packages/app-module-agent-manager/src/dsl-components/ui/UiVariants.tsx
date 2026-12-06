import { createContext, useContext } from 'react';
import { DEFAULT_UI_VARIANTS, type UiVariantValues } from '../logic/uiVariants.js';

/** The look of the page (logic/uiVariants.ts). Exported for the tests, which force a look. */
export const UiVariantsContext = createContext<UiVariantValues>(DEFAULT_UI_VARIANTS);

/** The current look of one design choice. */
export function useUiVariant<K extends keyof UiVariantValues>(key: K): UiVariantValues[K] {
  return useContext(UiVariantsContext)[key];
}

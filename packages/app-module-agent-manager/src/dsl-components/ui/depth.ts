import { useUiVariant } from './UiVariants.js';

/** The depth levels of the page (styles/agents.css): 0 is the top nav of the shell, the others are set with `data-depth`. */
export type DepthLevel = 1 | 2 | 3;

/**
 * The attribute that puts an element on a depth level while the Depth step question has a step, nothing for Current (the module is then unchanged).
 * Spread it on the element: `<div {...useDepth(2)}>`.
 */
export function useDepth(level: DepthLevel): { 'data-depth': DepthLevel } | Record<string, never> {
  return useUiVariant('depthStep') === 'current' ? {} : { 'data-depth': level };
}

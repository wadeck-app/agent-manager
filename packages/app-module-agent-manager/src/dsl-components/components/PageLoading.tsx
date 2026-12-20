import { Spinner } from '@wadeck-app/dsl-ui';
import { PageFontRoot } from '@/dsl-forks/PageFontRoot.js';
import { useDensityVars } from '../ui/useDensityVars.js';

export interface PageLoadingProps {
  /** The answer of the page source (`$sources.sessions`): undefined until the first answer, then ok or an error answer. Any answer hides the spinner. */
  answer?: unknown;
  /** What is being read, as one short line ("Reading the Claude Code sessions..."). */
  label: string;
}

/**
 * The loading line of a page: a spinner with a label while its source has not answered yet, nothing once any answer (ok or error) arrived.
 * Before the first answer the runner leaves `$sources.<name>` undefined, so the module area would be blank without it.
 *
 * @registryCategory atomic
 * @registryTags loading spinner page
 */
export function PageLoading({ answer, label }: PageLoadingProps) {
  useDensityVars();
  if (answer !== undefined && answer !== null) {
    return null;
  }
  return (
    <PageFontRoot spaced>
      <Spinner size="sm" label={label} />
    </PageFontRoot>
  );
}

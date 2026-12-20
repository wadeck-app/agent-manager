import { Text } from '@wadeck-app/dsl-ui';
import { PageFontCard } from '@/dsl-forks/PageFontCard.js';
import { useDensityVars } from '../ui/useDensityVars.js';

export interface PageNoteProps {
  /** The note, one short paragraph of plain text. */
  text: string;
}

/**
 * A boxed note of a page (what feeds it, what is not built yet), in the body size of the module (the density scale). The base Markdown reads the browser
 * scale (14 px) next to a table that reads 15 px.
 *
 * @registryCategory atomic
 * @registryTags note text
 */
export function PageNote({ text }: PageNoteProps) {
  useDensityVars();
  return (
    <PageFontCard>
      <Text text={text} size="sm" />
    </PageFontCard>
  );
}

import { Icon } from '@wadeck-app/dsl-ui';
import type { FolderEntryDto } from '@/dsl-components/shared.js';

/** The icon of a folder: a repository is told from a plain folder by its shape, not by a colour alone. */
export function FolderGlyph({ entry }: { entry: Pick<FolderEntryDto, 'hasGit' | 'isLink'> }) {
  const name = entry.hasGit ? 'git-fork' : entry.isLink ? 'link' : 'folder';
  const tone = entry.hasGit ? 'default' : 'muted';
  return <Icon name={name} size="sm" tone={tone} />;
}

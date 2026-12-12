import { Badge } from '@wadeck-app/dsl-ui';

/** The branch of a repository, in a badge: the icon and the text, never a colour alone. */
export function BranchBadge({ branch }: { branch: string | undefined }) {
  if (branch === undefined) {
    return null;
  }
  return <Badge label={branch} icon="git-branch" title={`Branch ${branch}`} />;
}

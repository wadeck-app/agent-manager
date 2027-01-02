import type { GroupColor } from '#dsl-components/shared.js';
import { GroupDotRender } from '#dsl-forks/GroupDotRender.js';

/** The color of a group as a small round mark; the color name is the text alternative (colour is never the only signal: the group name sits next to it). */
export function GroupDot({ color }: { color: GroupColor | null }) {
  return <GroupDotRender color={color} />;
}

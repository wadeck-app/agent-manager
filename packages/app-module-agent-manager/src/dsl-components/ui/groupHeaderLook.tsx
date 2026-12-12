import { Tooltip, Text } from '@wadeck-app/dsl-ui';
import type { GroupHeaderVariant } from '../logic/uiVariants.js';
import { TIP_FIT } from './tipWrap.js';
import { GROUP_STATE_EDGE, groupHeaderBox, groupHeaderCount, extractToneFromClass } from '../../commons/groupHeaderLook.js';
import { GroupHeaderNamePill } from '../../dsl-forks/GroupHeaderNamePill.js';

// Re-export for compatibility
export { GROUP_STATE_EDGE, groupHeaderBox, groupHeaderCount };

/** The name of a group: 11 px medium in the colour of `textClass` (herdr), 14 px bold in the content colour (bar), or an outlined pill in the colour of `textClass` (pill). */
export function GroupHeaderName({ variant, text, textClass, title }: { variant: GroupHeaderVariant; text: string; textClass: string; title?: string }) {
  if (variant === 'pill') {
    return <GroupHeaderNamePill text={text} textClass={textClass} title={title} />;
  }

  const sizeWeight = variant === 'bar' ? { size: 'sm' as const, weight: 'semibold' as const } : { size: 'xs' as const, weight: 'medium' as const };
  const tone = extractToneFromClass(textClass);

  // @formatter:off
  /* Missing dsl-ui capability: Text component with hue-based tone colors (text-hue-*, etc.) */
  // @formatter:on
  return (
    <Tooltip className={TIP_FIT} content={title ?? text} describe={false}>
      <Text text={text} truncate data-tip-fit="" tone={tone ?? 'default'} {...sizeWeight} />
    </Tooltip>
  );
}

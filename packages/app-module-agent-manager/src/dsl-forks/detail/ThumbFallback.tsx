/**
 * @fork
 * @upstream ImageFallback
 * @lacks a styled fallback span for a failed image bitmap decode with an icon and aria label
 * @considered Icon
 */
import { Icon } from '@wadeck-app/dsl-ui';

const FALLBACK_CLASS = 'flex h-14 w-20 items-center justify-center rounded border border-border bg-muted-bg text-muted';

export function ThumbFallback({ imageName }: { imageName: string }) {
  return (
    <span role="img" aria-label={imageName} className={FALLBACK_CLASS}>
      <Icon name="image-off" aria-hidden="true" size="sm" />
    </span>
  );
}

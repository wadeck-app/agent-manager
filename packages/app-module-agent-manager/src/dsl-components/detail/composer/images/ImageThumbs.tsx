import { IconButton, HorizontalStack, VerticalStack, Text } from '@wadeck-app/dsl-ui';
import { Tooltip } from '#dsl-components/detail/deps.js';
import { formatBytes } from './limits.js';
import { Thumb } from './Thumb.js';
import type { AttachedImage } from './types.js';

/** The attached images as thumbnails with their size and a remove button; a downscaled one says so in its tooltip. */
export function ImageThumbs({ images, onRemove, disabled }: { images: readonly AttachedImage[]; onRemove: (id: string) => void; disabled: boolean }) {
  if (images.length === 0) {
    return null;
  }
  return (
    <HorizontalStack as="ul" gap="gap-2" wrap ariaLabel="Attached images">
      {images.map((image) => (
        <VerticalStack key={image.id} as="li" gap="gap-0">
          <HorizontalStack align="items-start">
            <Tooltip content={image.note === undefined ? image.name : `${image.name}. ${image.note}`}>
              <Thumb image={image} />
            </Tooltip>
            <IconButton variant="secondary" size="icon-xs" aria-label={`Remove ${image.name}`} disabled={disabled} onClick={() => onRemove(image.id)} icon="x" />
          </HorizontalStack>
          <Text text={formatBytes(image.bytes) + (image.note === undefined ? '' : ' (shrunk)')} size="xs" tone="muted" mono tabular />
        </VerticalStack>
      ))}
    </HorizontalStack>
  );
}

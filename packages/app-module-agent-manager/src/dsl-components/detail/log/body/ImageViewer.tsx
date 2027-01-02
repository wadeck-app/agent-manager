import { useEffect } from 'react';
import { BitmapCanvas } from '#dsl-forks/detail/BitmapCanvas.js';
import { HorizontalStack, IconButton, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { AppDialog } from '#dsl-components/detail/deps.js';
import type { LoadedImage } from './useLogImages.js';

export interface ViewerItem {
  /** "Image 2 of 3". */
  label: string;
  image: LoadedImage;
}

/**
 * The enlarged view of one image of a message: a modal (the library Dialog: Escape, a click outside and the close button close it, the focus is trapped and goes
 * back to the thumbnail). The picture is fitted in the viewport at its own ratio. With several images, the buttons and the Left and Right keys go to the previous
 * and the next one.
 */
export function ImageViewer({ items, index, onIndex, onClose }: { items: readonly ViewerItem[]; index: number; onIndex: (index: number) => void; onClose: () => void }) {
  const several = items.length > 1;
  const previous = (index + items.length - 1) % items.length;
  const next = (index + 1) % items.length;
  useEffect(() => {
    if (!several) {
      return;
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'ArrowLeft') {
        onIndex(previous);
      } else if (event.key === 'ArrowRight') {
        onIndex(next);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [several, previous, next, onIndex]);
  const current = items[index];
  if (current === undefined) {
    return null;
  }
  const { label, image } = current;
  return (
    <AppDialog
      title={label}
      onClose={onClose}
      actions={
        several ? (
          <HorizontalStack gap="gap-2" align="items-center">
            <IconButton icon="arrow-left" aria-label="Previous image" onClick={() => onIndex(previous)} />
            <Text text={`${index + 1} / ${items.length}`} size="sm" tone="muted" tabular />
            <IconButton icon="arrow-right" aria-label="Next image" onClick={() => onIndex(next)} />
          </HorizontalStack>
        ) : undefined
      }
    >
      <VerticalStack gap="gap-2" align="items-center">
        <BitmapCanvas key={`${index}`} imageName={label} mediaType={image.mediaType} dataBase64={image.dataBase64} fit="contain" />
        {image.sourcePath === undefined ? null : <Text text={image.sourcePath} size="xs" tone="muted" mono wrap="anywhere" />}
      </VerticalStack>
    </AppDialog>
  );
}

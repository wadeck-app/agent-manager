/**
 * @fork
 * @upstream AttachmentStrip
 * @lacks a row of picture thumbnails of one message in which each picture is loading, ready or not shown, and a picture that is not shown says why on its own line (ImageGallery draws only pictures it can load from a URL, and the page CSP blocks a data: URL)
 * @considered ImageGallery, Image
 */
import { HorizontalStack, Skeleton, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { BitmapCanvas } from './BitmapCanvas.js';
import { ThumbButton } from './ThumbButton.js';

export type StripItem =
  | { state: 'loading'; label: string }
  | { state: 'ready'; label: string; mediaType: string; dataBase64: string; tooltip: string }
  /** `reason` is what the person reads: why it is not shown, where it came from, what to do. */
  | { state: 'failed'; label: string; reason: string };

export interface ImageStripProps {
  items: readonly StripItem[];
  /** A thumbnail was clicked (or Enter or Space was pressed on it): the position in `items`. */
  onOpen: (index: number) => void;
  /** The bytes of a ready item could not be drawn by the browser: the position and why. The caller turns the item into a failed one. */
  onUndrawable: (index: number, reason: string) => void;
}

/** Thumbnails of the pictures of a message (64 px squares, cropped), then one line per picture that is not shown. */
export function ImageStrip({ items, onOpen, onUndrawable }: ImageStripProps) {
  const failures = items.flatMap((item, index) => (item.state === 'failed' ? [{ index, label: item.label, reason: item.reason }] : []));
  return (
    <VerticalStack gap="gap-1">
      <HorizontalStack as="ul" gap="gap-2" wrap ariaLabel="Attached images">
        {items.map((item, index) => {
          if (item.state === 'failed') {
            return null;
          }
          return (
            <VerticalStack as="li" gap="gap-0" key={index}>
              {item.state === 'loading' ? (
                <Skeleton width="4rem" height="4rem" variant="block" />
              ) : (
                <ThumbButton label={`Enlarge ${item.label}`} tooltip={item.tooltip} onClick={() => onOpen(index)}>
                  <BitmapCanvas imageName={item.label} mediaType={item.mediaType} dataBase64={item.dataBase64} fit="cover" onFailed={(reason) => onUndrawable(index, reason)} />
                </ThumbButton>
              )}
            </VerticalStack>
          );
        })}
      </HorizontalStack>
      {failures.map((failure) => (
        <Text key={failure.index} text={`${failure.label} is not shown: ${failure.reason}`} size="sm" tone="warning" wrap="anywhere" />
      ))}
    </VerticalStack>
  );
}

import { useState } from 'react';
import { ImageStrip, type StripItem } from '#dsl-forks/detail/ImageStrip.js';
import type { LogEntry } from '#dsl-components/detail/deps.js';
import { ImageViewer } from './ImageViewer.js';
import { useLogImages } from './useLogImages.js';

/**
 * The images a user message carries, one thumbnail each (a click opens it enlarged). An image that cannot be shown says so on its own line, with the reason and the
 * path Claude Code recorded for it (as text); nothing is counted in a sentence.
 */
export function MessageImages({ entry }: { entry: Extract<LogEntry, { kind: 'user-prompt' }> }) {
  const total = entry.images.length;
  const states = useLogImages(entry.offset, total);
  const [undrawable, setUndrawable] = useState<Record<number, string>>({});
  const [open, setOpen] = useState<number | undefined>(undefined);
  const labelOf = (index: number): string => `Image ${index + 1} of ${total}`;
  const items = states.map((state, index): StripItem => {
    const label = labelOf(index);
    if (state.state === 'loading') {
      return { state: 'loading', label };
    }
    if (state.state === 'failed') {
      return { state: 'failed', label, reason: state.text };
    }
    const cannotDraw = undrawable[index];
    if (cannotDraw !== undefined) {
      return { state: 'failed', label, reason: `${cannotDraw}${state.image.sourcePath === undefined ? '' : ` Recorded source file: ${state.image.sourcePath}.`}` };
    }
    return { state: 'ready', label, mediaType: state.image.mediaType, dataBase64: state.image.dataBase64, tooltip: state.image.sourcePath ?? label };
  });
  // The images the viewer walks through: the ones that were read and could be drawn.
  const shown = items.flatMap((item, index) => {
    const state = states[index];
    return item.state === 'ready' && state?.state === 'ready' ? [{ index, label: item.label, image: state.image }] : [];
  });
  const position = open === undefined ? -1 : shown.findIndex((item) => item.index === open);
  return (
    <>
      <ImageStrip items={items} onOpen={setOpen} onUndrawable={(index, reason) => setUndrawable((previous) => ({ ...previous, [index]: reason }))} />
      {open !== undefined && position >= 0 ? <ImageViewer items={shown} index={position} onIndex={(next) => setOpen(shown[next]?.index)} onClose={() => setOpen(undefined)} /> : null}
    </>
  );
}

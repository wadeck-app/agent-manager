import { useContext, useEffect, useRef, useState } from 'react';
import type { ImageOk, ImageResponse } from '#dsl-components/detail/deps.js';
import { runAction } from '#dsl-components/detail/deps.js';
import { useFeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { LogSessionContext } from '../LogSessionContext.js';

export type LoadedImage = ImageOk['image'];

/** One image of a message: being read, here, or why it is not shown (the server's message and hint, or what went wrong on the way). */
export type LogImageState = { state: 'loading' } | { state: 'ready'; image: LoadedImage } | { state: 'failed'; text: string };

const NO_SESSION = 'This view does not know which session the message belongs to, so its images cannot be read. Reload the page.';

/** Images read already, so a row that is drawn again (scroll, filter) does not read them twice. The oldest are dropped past the cap. */
const CACHE_CAP = 60;
const cache = new Map<string, LoadedImage>();

function remember(key: string, image: LoadedImage): void {
  cache.delete(key);
  cache.set(key, image);
  for (const oldest of cache.keys()) {
    if (cache.size <= CACHE_CAP) {
      break;
    }
    cache.delete(oldest);
  }
}

/** Forgets every image read (tests). */
export function clearLogImageCache(): void {
  cache.clear();
}

const keyOf = (sessionId: string, offset: number, index: number): string => `${sessionId}:${offset}:${index}`;

/**
 * Reads the `count` images of the user message at `offset` (GET /sessions/:id/log/image, one request each, in parallel) and gives one state per image.
 * A failure is never silent: its state carries the text to show, with what to do.
 */
export function useLogImages(offset: number, count: number): LogImageState[] {
  const sessionId = useContext(LogSessionContext);
  const actions = useFeedActions();
  const latest = useRef(actions);
  latest.current = actions;
  const [loaded, setLoaded] = useState<Record<string, LogImageState>>({});

  useEffect(() => {
    if (sessionId === undefined) {
      return;
    }
    let cancelled = false;
    for (let index = 0; index < count; index += 1) {
      const key = keyOf(sessionId, offset, index);
      if (cache.has(key)) {
        continue;
      }
      void runAction<ImageResponse>(() => latest.current.readLogImage({ sessionId, offset, index })).then((result) => {
        if (cancelled) {
          return;
        }
        let next: LogImageState;
        if (!result.ok) {
          next = { state: 'failed', text: result.text };
        } else if (!result.value.ok) {
          const { message, hint } = result.value.error;
          next = { state: 'failed', text: hint === '' || message.includes(hint) ? message : `${message.replace(/\.$/, '')}. ${hint}` };
        } else {
          remember(key, result.value.image);
          next = { state: 'ready', image: result.value.image };
        }
        setLoaded((previous) => ({ ...previous, [key]: next }));
      });
    }
    return () => {
      cancelled = true;
    };
  }, [sessionId, offset, count]);

  return Array.from({ length: count }, (_unused, index): LogImageState => {
    if (sessionId === undefined) {
      return { state: 'failed', text: NO_SESSION };
    }
    const key = keyOf(sessionId, offset, index);
    const known = cache.get(key);
    return known !== undefined ? { state: 'ready', image: known } : (loaded[key] ?? { state: 'loading' });
  });
}

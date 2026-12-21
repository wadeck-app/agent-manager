/**
 * @fork
 * @upstream BitmapCanvas
 * @lacks an image drawn on a canvas from decoded bytes (the page CSP, img-src 'self', blocks a data: or blob: URL in an img), either cropped to fill a square box or fitted whole in the viewport, with a decode failure reported
 * @considered Image, ImageGallery
 */
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@wadeck-app/dsl-ui';

/** Side of the thumbnail box in CSS pixels (the canvas holds twice as many pixels, for a sharp picture on a dense screen). */
export const THUMB_SIDE = 64;
const PIXEL_RATIO = 2;

const THUMB_CLASS = 'h-16 w-16 rounded border border-border bg-muted-bg';
const FITTED_CLASS = 'h-auto max-h-[70vh] w-auto max-w-full rounded';
const FAILED_CLASS = 'flex h-16 w-16 items-center justify-center rounded border border-border bg-muted-bg text-muted';

function bytesOf(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export interface BitmapCanvasProps {
  /** What the image is, for a screen reader. */
  imageName: string;
  mediaType: string;
  dataBase64: string;
  /** `cover`: a square thumbnail, centred, the overflow cropped. `contain`: the whole picture at its own ratio, never larger than the viewport. */
  fit: 'cover' | 'contain';
  /** Called once with the reason when the bytes cannot be drawn (the browser cannot decode them, or has no canvas). */
  onFailed?: (reason: string) => void;
}

/** The picture is drawn from its bytes: a failure shows the "image off" icon in the same box, and says why through `onFailed`. */
export function BitmapCanvas({ imageName, mediaType, dataBase64, fit, onFailed }: BitmapCanvasProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  // The parent may pass a new function at each render: the effect must not redraw for it.
  const report = useRef(onFailed);
  report.current = onFailed;

  useEffect(() => {
    let cancelled = false;
    const fail = (reason: string): void => {
      if (!cancelled) {
        setFailed(true);
        report.current?.(reason);
      }
    };
    if (typeof createImageBitmap === 'undefined') {
      fail('This browser cannot decode images (createImageBitmap is missing).');
      return;
    }
    void (async () => {
      try {
        const bitmap = await createImageBitmap(new Blob([bytesOf(dataBase64)], { type: mediaType }));
        const target = canvas.current;
        const context = target?.getContext('2d') ?? null;
        if (cancelled || target === null || context === null) {
          bitmap.close();
          if (!cancelled) {
            fail('The page has no canvas to draw the image on.');
          }
          return;
        }
        if (fit === 'contain') {
          target.width = bitmap.width;
          target.height = bitmap.height;
          context.drawImage(bitmap, 0, 0);
        } else {
          const side = THUMB_SIDE * PIXEL_RATIO;
          const scale = Math.max(side / bitmap.width, side / bitmap.height);
          const width = bitmap.width * scale;
          const height = bitmap.height * scale;
          context.drawImage(bitmap, (side - width) / 2, (side - height) / 2, width, height);
        }
        bitmap.close();
      } catch {
        fail('The browser could not decode the image: the file is damaged or in a format it does not support.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [dataBase64, mediaType, fit]);

  if (failed) {
    return (
      <span role="img" aria-label={`${imageName} (cannot be drawn)`} className={FAILED_CLASS}>
        <Icon name="image-off" aria-hidden="true" size="sm" />
      </span>
    );
  }
  const side = THUMB_SIDE * PIXEL_RATIO;
  return <canvas ref={canvas} role="img" aria-label={imageName} {...(fit === 'cover' ? { width: side, height: side } : {})} className={fit === 'cover' ? THUMB_CLASS : FITTED_CLASS} />;
}

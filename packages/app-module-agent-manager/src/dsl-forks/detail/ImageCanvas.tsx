/**
 * @fork
 * @upstream BitmapCanvas
 * @lacks a canvas element that renders a decoded image bitmap at a fixed size with border and background styling
 * @considered Card
 */
import { forwardRef } from 'react';

export const ImageCanvas = forwardRef<
  HTMLCanvasElement,
  { imageName: string; width: number; height: number }
>(function ImageCanvas({ imageName, width, height }, ref) {
  return <canvas ref={ref} role="img" aria-label={imageName} width={width} height={height} className="h-14 w-20 rounded border border-border bg-muted-bg" />;
});

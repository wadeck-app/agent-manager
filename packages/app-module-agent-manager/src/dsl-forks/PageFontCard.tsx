/**
 * @fork
 * @upstream CardFont
 * @lacks a Card whose root element carries the module font family (the `font-am` utility): a business component cannot pass `className`, and a wrapper element around the Card would be one more box in the page layout
 * @considered Card, VerticalStack
 */

import { Card } from '@wadeck-app/dsl-ui';
import type { ReactNode } from 'react';

/** The Card of a module page in Geist (`font-am` on the Card root itself): small padding, no shadow, as the note of a page. */
export function PageFontCard({ children }: { children: ReactNode }) {
  return (
    <Card className="font-am" padding="sm" shadow={false}>
      {children}
    </Card>
  );
}

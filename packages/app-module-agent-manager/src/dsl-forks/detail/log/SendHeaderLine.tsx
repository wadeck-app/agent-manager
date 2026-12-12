/**
 * @fork
 * @upstream none
 * @lacks HorizontalStack has no minimum height
 * @considered HorizontalStack
 */
import type { ReactNode } from 'react';
import { SEND_LINE } from '../../../commons/sendStatusClasses.js';

export function SendHeaderLine({ children }: { children: ReactNode }) {
  return <div data-send-line="" className={`flex items-center ${SEND_LINE}`}>{children}</div>;
}

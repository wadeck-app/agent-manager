/**
 * @fork
 * @upstream HorizontalStack
 * @lacks a minimum height on a stack: the header line of a sent message must be as high as one holding the thread button
 * @considered HorizontalStack
 */
import type { ReactNode } from 'react';
import { SEND_LINE } from '../../../commons/sendStatusClasses.js';

export function SendHeaderLine({ children }: { children: ReactNode }) {
  return <div data-send-line="" className={`flex items-center ${SEND_LINE}`}>{children}</div>;
}

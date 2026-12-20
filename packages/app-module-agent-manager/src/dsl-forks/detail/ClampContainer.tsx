/**
 * @fork
 * @upstream ScrollFadeClamped
 * @lacks a scroll region with a max-height clamp in line heights and a fade mask at the bottom for text overflow
 * @considered VerticalStack, ScrollArea
 */
import { type ReactNode } from 'react';

const FADE = '[mask-image:linear-gradient(to_bottom,black_70%,transparent)]';

export function ClampContainer({
  lines,
  open,
  cut,
  children,
  innerRef,
}: {
  lines: number;
  open: boolean;
  cut: boolean;
  children: ReactNode;
  innerRef: React.Ref<HTMLDivElement>;
}) {
  return (
    <div ref={innerRef} data-clamped={cut ? 'true' : undefined} style={open ? undefined : { maxHeight: `${lines}lh` }} className={`w-full min-w-0 overflow-hidden text-am-sm leading-am-log ${cut ? FADE : ''}`}>
      {children}
    </div>
  );
}

import { ButtonAction, VerticalStack } from '@wadeck-app/dsl-ui';
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ClampContainer } from '../../../dsl-forks/detail/ClampContainer.js';
import { ClampFooterPlaceholder } from '../../../dsl-forks/detail/ClampFooterPlaceholder.js';
import { ClampFooterContext } from './ClampFooterContext.js';

/**
 * A long message cut at `lines` lines with Show more (the layouts that clamp, see chatLayouts.ts). No `lines`: the children as they are, nothing added.
 * The cut is a max height in line heights (the body is blocks, which line-clamp does not cut), and the button only exists when the text overflows.
 */
export function ClampedBody({ lines, children }: { lines: number | undefined; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // Under the fade, above "Show more": the notes of the content ("Shortened: show the full text") are drawn here, so the fade never hides them.
  const [footer, setFooter] = useState<HTMLDivElement | null>(null);
  const slot = useMemo(() => ({ footer, setOpen }), [footer]);
  useLayoutEffect(() => {
    const element = box.current;
    if (lines === undefined || element === null || open) {
      return undefined;
    }
    const measure = (): void => setOverflows(element.scrollHeight > element.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [lines, open]);
  if (lines === undefined) {
    return <>{children}</>;
  }
  const cut = overflows && !open;
  return (
    <VerticalStack gap="gap-1" align="items-start">
      <ClampContainer lines={lines} open={open} cut={cut} innerRef={box}>
        <ClampFooterContext.Provider value={slot}>{children}</ClampFooterContext.Provider>
      </ClampContainer>
      <ClampFooterPlaceholder setRef={setFooter} />
      {overflows ? <ButtonAction variant="link" size="xs" label={open ? 'Show less' : 'Show more'} ariaLabel={open ? 'Show less of this message' : 'Show more of this message'} onClick={() => setOpen(!open)} /> : null}
    </VerticalStack>
  );
}

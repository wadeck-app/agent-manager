/**
 * @fork
 * @upstream FloatingPanel
 * @lacks fixed positioning at pointer coordinates with auto-repositioning when off-screen, auto-focus on data-autofocus, and close on Escape or outside click
 * @considered Dialog, Popover
 */

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const MARGIN = 8;
const POPUP_SURFACE = 'rounded-lg border border-[color:color-mix(in_srgb,var(--color-border)_40%,var(--color-muted))] bg-[color:color-mix(in_srgb,var(--color-surface)_50%,var(--color-muted-bg))] shadow-[0_12px_32px_-4px_rgb(0_0_0/0.28),0_2px_6px_rgb(0_0_0/0.14)]';

export function FloatingPanelFork({ x, y, width = 260, label, onClose, children }: { x: number; y: number; width?: number; label: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ left: x, top: y });
  const close = useRef(onClose);
  close.current = onClose;

  // Measured once it is drawn: pushed left and up when it would leave the window.
  useLayoutEffect(() => {
    const rect = box.current?.getBoundingClientRect();
    const height = rect?.height ?? 0;
    setPlace({ left: Math.max(MARGIN, Math.min(x, window.innerWidth - width - MARGIN)), top: Math.max(MARGIN, Math.min(y, window.innerHeight - height - MARGIN)) });
  }, [x, y, width]);

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const target = box.current?.querySelector<HTMLElement>('[data-autofocus]') ?? box.current?.querySelector<HTMLElement>('button, input, [tabindex]');
    target?.focus();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close.current();
      }
    };
    const onPointer = (event: PointerEvent): void => {
      if (box.current !== null && event.target instanceof Node && !box.current.contains(event.target)) {
        close.current();
      }
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onPointer, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', onPointer, true);
      if (before?.isConnected === true) {
        before.focus();
      }
    };
  }, []);

  return (
    <div ref={box} role="dialog" aria-label={label} style={{ position: 'fixed', left: place.left, top: place.top, width }} className={`z-50 flex flex-col gap-1 ${POPUP_SURFACE} p-2 text-am-sm`}>
      {children}
    </div>
  );
}

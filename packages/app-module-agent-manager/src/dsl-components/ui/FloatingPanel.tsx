import { type ReactNode } from 'react';
import { FloatingPanelFork } from '../../dsl-forks/FloatingPanelFork.js';

/**
 * A small panel at a point of the window (a context menu, a settings popover): fixed, so a scrolling list does not clip it, and kept inside the window.
 * Escape or a press outside closes it and the focus goes back to what had it; the focus moves into the panel when it opens (`data-autofocus` first).
 */
export function FloatingPanel({ x, y, width = 260, label, onClose, children }: { x: number; y: number; width?: number; label: string; onClose: () => void; children: ReactNode }) {
  return <FloatingPanelFork x={x} y={y} width={width} label={label} onClose={onClose}>{children}</FloatingPanelFork>;
}

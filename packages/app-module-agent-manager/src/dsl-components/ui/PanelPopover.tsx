import { Popover } from '@wadeck-app/dsl-ui';
import type { ReactNode } from 'react';
import { NamedPanel } from './NamedPanel.js';
import { Scope } from './Scope.js';

export interface PanelPopoverProps {
  /** The button that opens the panel (the first focusable element of it is the one that gets aria-expanded and the focus back). */
  trigger: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The accessible name of the panel : the `ariaLabel` of the library Popover (it warns in development when it is missing). */
  label: string;
  /** CSS selector of the element of the panel that takes the focus when it opens. */
  focusOnOpen: string;
  side?: 'top' | 'bottom';
  align?: 'start' | 'center' | 'end';
  /** The size of the panel, by the props of the library Popover. */
  width?: 'sm' | 'lg' | 'viewport';
  maxHeight?: 'screen';
  padded?: 'sm';
  /** The look the props above do not say (text color, own scroll): the surface comes from the library panel and styles/agents.css. */
  className?: string;
  /** Makes the panel itself focusable by script (tabindex -1), to give it the focus when it has no control to take it. */
  focusable?: boolean;
  children: ReactNode;
}

/**
 * The small popovers of the toolbar and the composer (layout menu, notices, text size, overflow menu, transport) on the library Popover: Escape and a click
 * outside close it, the focus goes to `focusOnOpen` when it opens and back to the trigger when it closes. The library portals the panel to the body, outside
 * `.agents-scope`, so the content is wrapped in a Scope (the scoped utilities and the density apply) and carries its own look in `className`.
 */
export function PanelPopover({ trigger, open, onOpenChange, label, focusOnOpen, side = 'bottom', align = 'start', width, maxHeight, padded, className = '', focusable = false, children }: PanelPopoverProps) {
  return (
    <Popover trigger={trigger} open={open} onOpenChange={onOpenChange} side={side} align={align} focusOnOpen={focusOnOpen} padded={padded ?? false} width={width} maxHeight={maxHeight} ariaLabel={label}>
      <Scope>
        <NamedPanel className={className} focusable={focusable}>
          {children}
        </NamedPanel>
      </Scope>
    </Popover>
  );
}

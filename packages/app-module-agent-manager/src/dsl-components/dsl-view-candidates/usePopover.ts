import { useEffect, useId, useRef, useState, type RefObject } from 'react';

/** The trigger the focus returns to when no `triggerSelector` is given. */
export const DEFAULT_TRIGGER_SELECTOR = 'button[aria-expanded]';

export interface PopoverState {
	open: boolean;
	setOpen: (open: boolean) => void;
	/** The wrapper of the trigger and the panel: a pointer press outside it closes the popover. */
	box: RefObject<HTMLDivElement | null>;
	/** A stable id for the panel (`aria-controls` of the trigger, `id` of the panel). */
	panelId: string;
}

/**
 * @dsl-view-candidate status: incubating
 * @registryCategory hook
 *
 * The behaviour every small popover shares: Escape or a pointer press outside closes it, the focus goes into the panel when it opens (to the first element
 * of the wrapper matching `focusOnOpen`) and comes back to the trigger (`triggerSelector`, `button[aria-expanded]` by default, looked up in the wrapper) when
 * it closes. The caller renders the wrapper (`ref={box}`), the trigger and the panel.
 *
 * Escape is handled in the capture phase and stops there, so it closes only the popover when it sits inside a dialog. An empty `focusOnOpen` is a mistake of
 * the caller and throws: a popover that opens without moving the focus is not reachable from the keyboard.
 */
export function usePopover(focusOnOpen: string, triggerSelector: string = DEFAULT_TRIGGER_SELECTOR): PopoverState {
	if (focusOnOpen.trim() === '') {
		throw new Error('usePopover needs a CSS selector in `focusOnOpen` (the element of the panel that takes the focus when it opens), for example "input, button".');
	}
	const [open, setOpen] = useState(false);
	const panelId = useId();
	const box = useRef<HTMLDivElement>(null);
	const wasOpen = useRef(false);

	useEffect(() => {
		if (!open) {
			if (wasOpen.current) {
				box.current?.querySelector<HTMLElement>(triggerSelector)?.focus();
			}
			wasOpen.current = false;
			return;
		}
		wasOpen.current = true;
		box.current?.querySelector<HTMLElement>(focusOnOpen)?.focus();
		const onKey = (event: KeyboardEvent): void => {
			if (event.key === 'Escape') {
				event.preventDefault();
				event.stopPropagation();
				setOpen(false);
			}
		};
		const onPointer = (event: PointerEvent): void => {
			if (box.current !== null && event.target instanceof Node && !box.current.contains(event.target)) {
				setOpen(false);
			}
		};
		document.addEventListener('keydown', onKey, true);
		document.addEventListener('pointerdown', onPointer);
		return () => {
			document.removeEventListener('keydown', onKey, true);
			document.removeEventListener('pointerdown', onPointer);
		};
	}, [open, focusOnOpen, triggerSelector]);

	return { open, setOpen, box, panelId };
}

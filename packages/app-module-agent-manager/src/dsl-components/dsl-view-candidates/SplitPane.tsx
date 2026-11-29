import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

/** The least the user can give the first pane, in px. */
export const MIN_LIST_WIDTH = 240;
/** The most the user can give the first pane, and the most the automatic width reaches, in px. */
export const MAX_LIST_WIDTH = 640;
/** The automatic width never goes under this, in px. */
export const DEFAULT_LIST_WIDTH = 300;
/** Share of the container the first pane takes until the user drags the separator, when `defaultShare` is not given. */
export const DEFAULT_SHARE = 0.22;
/** The second pane keeps at least `1 - maxShare` of the container, whatever the user asks for, when `maxShare` is not given. */
export const DEFAULT_MAX_SHARE = 0.45;
const STEP = 16;
const SEPARATOR_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';
const SEPARATOR_CLASS = `hidden w-1.5 shrink-0 cursor-col-resize border-x border-border bg-muted-bg hover:bg-primary lg:block ${SEPARATOR_RING}`;

/** Keeps a width inside the limits: the absolute ones, and no more than `maxShare` of the container when that is known (`container` above 0). */
export function clampWidth(width: number, container = 0, maxShare: number = DEFAULT_MAX_SHARE): number {
	const max = container > 0 ? Math.max(MIN_LIST_WIDTH, Math.min(MAX_LIST_WIDTH, Math.floor(container * maxShare))) : MAX_LIST_WIDTH;
	return Math.min(max, Math.max(MIN_LIST_WIDTH, Math.round(width)));
}

/** The width of the first pane while the user has not chosen one: a share of the container, so it grows with the screen. */
export function autoListWidth(container: number, share: number = DEFAULT_SHARE): number {
	return Math.min(MAX_LIST_WIDTH, Math.max(DEFAULT_LIST_WIDTH, Math.round(container * share)));
}

/**
 * The width the user chose and saved under `storageKey`, or undefined when nothing valid is saved. A storage that throws (private mode) means "nothing
 * saved", with one warning so the cause is visible.
 */
export function readSavedWidth(storageKey: string, maxShare: number = DEFAULT_MAX_SHARE): number | undefined {
	try {
		const saved = Number(window.localStorage.getItem(storageKey));
		return Number.isFinite(saved) && saved > 0 ? clampWidth(saved, 0, maxShare) : undefined;
	} catch (error) {
		console.warn(`SplitPane: the saved width under "${storageKey}" cannot be read (${String(error)}); the automatic width is used.`);
		return undefined;
	}
}

function saveWidth(storageKey: string, width: number): void {
	try {
		window.localStorage.setItem(storageKey, String(width));
	} catch (error) {
		console.warn(`SplitPane: the width cannot be saved under "${storageKey}" (${String(error)}); it resets on reload.`);
	}
}

export interface SplitPaneProps {
	/** The first pane (a list, a navigation). */
	list: ReactNode;
	/** The second pane (the detail of the item chosen in the first one). */
	detail: ReactNode;
	/** An item is open: below the breakpoint the second pane replaces the first (stacked); the caller renders its own back control in it. */
	detailOpen: boolean;
	/** The key the chosen width is saved under (localStorage). Required, and unique per place that uses the component: two panes with one key would share a width. */
	storageKey: string;
	/** Share of the container the first pane takes until the user chooses a width, between 0 and 1. Default 0.22. */
	defaultShare?: number;
	/** The most of the container the first pane may take, between 0 and 1: the second pane keeps the rest. Default 0.45. */
	maxShare?: number;
	/** Name of the separator for assistive technology. Default "Resize the panes". */
	separatorLabel?: string;
	/** Accessible name of the first pane (it then has the role "region"). Not set: the pane has no role. */
	listLabel?: string;
	/** Accessible name of the second pane (it then has the role "region"). Not set: the pane has no role. */
	detailLabel?: string;
}

function shareProblem(name: string, value: number): string | undefined {
	return Number.isFinite(value) && value > 0 && value <= 1 ? undefined : `SplitPane: \`${name}\` must be a number above 0 and at most 1, received ${String(value)}.`;
}

/**
 * @dsl-view-candidate status: incubating
 * @registryCategory layout
 *
 * Two panes side by side with a resizable separator. The first pane takes `defaultShare` of the container (measured with a ResizeObserver, so it grows with
 * the screen) until the user drags the separator, or focuses it and presses the arrow keys (Home and End for the limits): that width is then kept under
 * `storageKey`. A width that is only clamped for display (a small window) is never written back, so the choice comes back when the window grows again.
 * Below the lg breakpoint (1024 px) one pane is shown at a time: the first one, or the second once `detailOpen`.
 */
export function SplitPane({
	list,
	detail,
	detailOpen,
	storageKey,
	defaultShare = DEFAULT_SHARE,
	maxShare = DEFAULT_MAX_SHARE,
	separatorLabel = 'Resize the panes',
	listLabel,
	detailLabel,
}: SplitPaneProps) {
	if (storageKey.trim() === '') {
		throw new Error('SplitPane needs a `storageKey` (the localStorage key the chosen width is saved under), for example "my-app.listWidth".');
	}
	const problem = shareProblem('defaultShare', defaultShare) ?? shareProblem('maxShare', maxShare);
	if (problem !== undefined) {
		throw new Error(problem);
	}
	const box = useRef<HTMLDivElement>(null);
	const [container, setContainer] = useState(0);
	// The width the user chose, as saved. Only a drag or a key step writes it.
	const [chosen, setChosen] = useState<number | undefined>(() => readSavedWidth(storageKey, maxShare));
	// The width during a drag: shown at once, saved once when the pointer is released (not on every move).
	const [live, setLive] = useState<number | undefined>(undefined);
	const drag = useRef<{ startX: number; startWidth: number; lastWidth: number } | undefined>(undefined);
	// The pointer and key handlers read the current container and width from refs: a handler created in an earlier render would clamp against a stale size.
	const containerRef = useRef(0);

	// A layout effect: the measure and the re-render it causes both happen before the browser paints, so the first paint already has the clamped width.
	useLayoutEffect(() => {
		const element = box.current;
		if (element === null) {
			return;
		}
		const measure = (): void => {
			containerRef.current = element.clientWidth;
			setContainer(element.clientWidth);
		};
		measure();
		const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
		observer?.observe(element);
		return () => observer?.disconnect();
	}, []);

	const shown = live ?? (chosen === undefined ? autoListWidth(container, defaultShare) : clampWidth(chosen, container, maxShare));
	const widthRef = useRef(shown);
	widthRef.current = shown;

	const choose = useCallback(
		(next: number) => {
			setChosen(next);
			saveWidth(storageKey, next);
		},
		[storageKey],
	);

	const onPointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
		event.currentTarget.setPointerCapture(event.pointerId);
		drag.current = { startX: event.clientX, startWidth: widthRef.current, lastWidth: widthRef.current };
	}, []);
	const onPointerMove = useCallback(
		(event: PointerEvent<HTMLDivElement>) => {
			const current = drag.current;
			if (current !== undefined) {
				current.lastWidth = clampWidth(current.startWidth + event.clientX - current.startX, containerRef.current, maxShare);
				setLive(current.lastWidth);
			}
		},
		[maxShare],
	);
	const endDrag = useCallback(() => {
		const current = drag.current;
		drag.current = undefined;
		if (current !== undefined && current.lastWidth !== current.startWidth) {
			choose(current.lastWidth);
		}
		setLive(undefined);
	}, [choose]);
	// A step starts from the width that is SHOWN (on a narrow window that is the clamped one), then saves the new width: the first key press is the user's choice.
	const onKeyDown = useCallback(
		(event: KeyboardEvent<HTMLDivElement>) => {
			const current = widthRef.current;
			// @formatter:off
			const next =
				event.key === 'ArrowLeft' ? current - STEP :
				event.key === 'ArrowRight' ? current + STEP :
				event.key === 'Home' ? MIN_LIST_WIDTH :
				event.key === 'End' ? MAX_LIST_WIDTH :
				undefined;
			// @formatter:on
			if (next !== undefined) {
				event.preventDefault();
				choose(clampWidth(next, containerRef.current, maxShare));
			}
		},
		[choose, maxShare],
	);

	return (
		<div ref={box} className="flex h-full min-h-0 w-full overflow-hidden" style={{ '--split-pane-first-w': `${shown}px` } as CSSProperties}>
			<div
				data-pane="list"
				role={listLabel === undefined ? undefined : 'region'}
				aria-label={listLabel}
				className={`${detailOpen ? 'hidden lg:flex' : 'flex'} relative min-h-0 w-full shrink-0 flex-col lg:w-[var(--split-pane-first-w)]`}
			>
				{list}
			</div>
			<div
				role="separator"
				aria-orientation="vertical"
				aria-label={separatorLabel}
				aria-valuemin={MIN_LIST_WIDTH}
				aria-valuemax={MAX_LIST_WIDTH}
				aria-valuenow={shown}
				tabIndex={0}
				onPointerDown={onPointerDown}
				onPointerMove={onPointerMove}
				onPointerUp={endDrag}
				onPointerCancel={endDrag}
				onKeyDown={onKeyDown}
				className={SEPARATOR_CLASS}
			/>
			<div
				data-pane="detail"
				role={detailLabel === undefined ? undefined : 'region'}
				aria-label={detailLabel}
				className={`${detailOpen ? 'flex' : 'hidden lg:flex'} min-h-0 min-w-0 flex-1 flex-col`}
			>
				{detail}
			</div>
		</div>
	);
}

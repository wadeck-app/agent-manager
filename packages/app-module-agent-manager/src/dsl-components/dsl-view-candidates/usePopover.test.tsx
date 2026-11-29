import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { usePopover } from './usePopover.js';

function Demo({ focusOnOpen = 'input' }: { focusOnOpen?: string }) {
	const { open, setOpen, box, panelId } = usePopover(focusOnOpen);
	return (
		<div>
			<div ref={box}>
				<button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
					Toggle
				</button>
				{open ? (
					<div id={panelId} role="dialog" aria-label="Panel">
						<input aria-label="Field" />
					</div>
				) : null}
			</div>
			<button type="button">Elsewhere</button>
		</div>
	);
}

describe('usePopover', () => {
	it('moves the focus to the first element matching the selector when it opens', () => {
		render(<Demo />);
		fireEvent.click(screen.getByRole('button', { name: 'Toggle' }));
		expect(screen.getByRole('textbox', { name: 'Field' })).toHaveFocus();
	});

	it('closes on Escape and gives the focus back to the trigger', () => {
		render(<Demo />);
		const trigger = screen.getByRole('button', { name: 'Toggle' });
		fireEvent.click(trigger);
		fireEvent.keyDown(screen.getByRole('textbox', { name: 'Field' }), { key: 'Escape' });
		expect(screen.queryByRole('dialog')).toBeNull();
		expect(trigger).toHaveFocus();
	});

	it('closes on a pointer press outside the wrapper, and stays open for a press inside it', () => {
		render(<Demo />);
		fireEvent.click(screen.getByRole('button', { name: 'Toggle' }));
		fireEvent.pointerDown(screen.getByRole('textbox', { name: 'Field' }));
		expect(screen.getByRole('dialog')).toBeInTheDocument();
		fireEvent.pointerDown(screen.getByRole('button', { name: 'Elsewhere' }));
		expect(screen.queryByRole('dialog')).toBeNull();
		expect(screen.getByRole('button', { name: 'Toggle' })).toHaveFocus();
	});

	it('does not grab the focus on mount', () => {
		render(<Demo />);
		expect(screen.getByRole('button', { name: 'Toggle' })).not.toHaveFocus();
	});

	it('ignores other keys', () => {
		render(<Demo />);
		fireEvent.click(screen.getByRole('button', { name: 'Toggle' }));
		fireEvent.keyDown(screen.getByRole('textbox', { name: 'Field' }), { key: 'a' });
		expect(screen.getByRole('dialog')).toBeInTheDocument();
	});

	it('exposes the open state on the trigger', () => {
		render(<Demo />);
		const trigger = screen.getByRole('button', { name: 'Toggle' });
		expect(trigger).toHaveAttribute('aria-expanded', 'false');
		fireEvent.click(trigger);
		expect(trigger).toHaveAttribute('aria-expanded', 'true');
		expect(trigger).toHaveAttribute('aria-controls', screen.getByRole('dialog').id);
	});

	it('throws a readable error when the focus selector is empty', () => {
		const quiet = (): void => undefined;
		const original = console.error;
		console.error = quiet;
		try {
			expect(() => render(<Demo focusOnOpen=" " />)).toThrow(/needs a CSS selector in `focusOnOpen`/);
		} finally {
			console.error = original;
		}
	});
});

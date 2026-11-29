import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Banner } from './Banner.js';

describe('Banner', () => {
	it('announces an error at once (role alert)', () => {
		render(<Banner tone="error">Broken</Banner>);
		expect(screen.getByRole('alert').textContent).toBe('Broken');
		expect(screen.queryByRole('status')).toBeNull();
	});

	it.each(['warning', 'info'] as const)('announces %s politely (role status)', (tone) => {
		render(<Banner tone={tone}>Heads up</Banner>);
		expect(screen.getByRole('status').textContent).toBe('Heads up');
		expect(screen.queryByRole('alert')).toBeNull();
	});

	it('renders rich content', () => {
		render(
			<Banner tone="info">
				Saved <strong>3 items</strong> in <a href="#log">the log</a>
			</Banner>,
		);
		expect(screen.getByText('3 items').tagName).toBe('STRONG');
		expect(screen.getByRole('link', { name: 'the log' })).toBeTruthy();
	});

	it('renders the action after the children', () => {
		render(
			<Banner tone="error" action={<a href="#retry">Retry</a>}>
				Failed
			</Banner>,
		);
		const banner = screen.getByRole('alert');
		const action = screen.getByRole('link', { name: 'Retry' });
		const body = screen.getByText('Failed');
		expect(banner.lastElementChild).toBe(action);
		expect(body.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('renders no action slot when none is given', () => {
		render(<Banner tone="warning">Careful</Banner>);
		// The icon and the message only.
		expect(screen.getByRole('status').children).toHaveLength(2);
	});

	it('hides the icon from assistive technology', () => {
		render(<Banner tone="info">Note</Banner>);
		const icon = screen.getByRole('status').querySelector('svg');
		expect(icon).not.toBeNull();
		expect(icon?.getAttribute('aria-hidden')).toBe('true');
	});

	it('wraps: the message keeps a minimum width and breaks long words', () => {
		render(<Banner tone="info">Note</Banner>);
		const banner = screen.getByRole('status');
		expect(banner.className).toContain('flex-wrap');
		const body = screen.getByText('Note');
		expect(body.className).toContain('min-w-[10rem]');
		expect(body.className).toContain('flex-1');
		expect(body.className).toContain('break-words');
	});
});

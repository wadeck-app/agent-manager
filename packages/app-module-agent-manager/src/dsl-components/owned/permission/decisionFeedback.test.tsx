import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { HcPermissionPromptDto, OwnedPermissionDto } from '#dsl-components/shared.js';
import { HcPermissionPrompt } from './HcPermissionPrompt.js';
import { PermissionRequest } from './PermissionRequest.js';

// User feedback 2026-12-06: every button gives feedback. The button the user clicked is the busy one (Allow used to spin even when Deny was clicked).
const hc: HcPermissionPromptDto = {
  promptId: '0123456789abcdef',
  terminal: 't21',
  tool: 'Bash',
  header: 'Bash command',
  description: 'Create am-allow.txt file',
  body: 'touch am-allow.txt',
  notice: '',
  question: 'Do you want to proceed?',
  options: [
    { number: 1, label: 'Yes' },
    { number: 3, label: 'No' },
  ],
  statusMessage: 'approve Bash: touch am-allow.txt',
};
const request: OwnedPermissionDto = { requestId: 'req-1', toolName: 'Bash', input: { command: 'npm test' }, description: 'Run the tests', receivedAt: 100 };

describe.each([
  ['the terminal dialog', (inFlight: 'allow' | 'deny' | undefined) => render(<HcPermissionPrompt prompt={hc} inFlight={inFlight} onDecide={vi.fn()} />)],
  ['the Web permission request', (inFlight: 'allow' | 'deny' | undefined) => render(<PermissionRequest request={request} total={1} inFlight={inFlight} onDecide={vi.fn()} />)],
])('%s', (_name, mount) => {
  it('shows Deny busy and Allow only off when Deny was clicked', () => {
    mount('deny');
    expect(screen.getByRole('button', { name: /Deny/ })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: /Allow once/ })).not.toHaveAttribute('aria-busy');
    expect(screen.getByRole('button', { name: /Allow once/ })).toBeDisabled();
  });

  it('shows Allow busy and Deny only off when Allow was clicked', () => {
    mount('allow');
    expect(screen.getByRole('button', { name: /Allow once/ })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: /Deny/ })).not.toHaveAttribute('aria-busy');
    expect(screen.getByRole('button', { name: /Deny/ })).toBeDisabled();
  });

  it('has both buttons usable when nothing is in flight', () => {
    mount(undefined);
    expect(screen.getByRole('button', { name: /Deny/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Allow once/ })).toBeEnabled();
  });
});

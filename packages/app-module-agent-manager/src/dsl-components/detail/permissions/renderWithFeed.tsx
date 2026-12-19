import { render as renderBase, type RenderResult } from '@testing-library/react';
import { vi } from 'vitest';
import type { ReactElement } from 'react';
import { GuardrailsFeedProvider } from './GuardrailsFeedContext.js';
import { overview } from '@/dsl-components/logic/permissionsFixtures.js';

/** `render` with the `guardrails` page source answered (no bypass, no problem), as the Workspace does for the detail pane. */
export function render(ui: ReactElement): RenderResult {
  const wrap = (node: ReactElement) => (
    <GuardrailsFeedProvider guardrails={overview([])} grants={undefined} rules={undefined} backgroundTasks={undefined} onRefresh={vi.fn(async () => undefined)}>
      {node}
    </GuardrailsFeedProvider>
  );
  const result = renderBase(wrap(ui));
  return { ...result, rerender: (next) => result.rerender(wrap(next as ReactElement)) };
}

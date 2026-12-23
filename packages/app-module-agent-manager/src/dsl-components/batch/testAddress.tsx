import { ButtonAction, Text, UrlParamContext, VerticalStack, type UrlParamService } from '@wadeck-app/dsl-ui';
import { useMemo, useState, type ReactNode } from 'react';

interface History {
  entries: Record<string, string>[];
  index: number;
}

/** The query string of the current entry, as `TestAddress` shows it: `screen.getByRole('status', { name: ADDRESS_LABEL })`. */
export const ADDRESS_LABEL = 'address';

/**
 * Test support: an address with a browser history. `replace: false` pushes an entry, anything else replaces the current one, `remove` and a null value delete keys, as the
 * host service does. The buttons "history back" and "history forward" move in it.
 */
export function TestAddress({ initial = {}, children }: { initial?: Record<string, string>; children: ReactNode }) {
  const [history, setHistory] = useState<History>({ entries: [initial], index: 0 });
  const params = history.entries[history.index] ?? {};
  const service = useMemo<UrlParamService>(
    () => ({
      get: (key) => params[key] ?? null,
      set: (key, value, opts) =>
        setHistory((current) => {
          const next = { ...(current.entries[current.index] ?? {}) };
          if (value === null) {
            delete next[key];
          } else {
            next[key] = value;
          }
          (opts?.remove ?? []).forEach((removed) => delete next[removed]);
          if (opts?.replace === false) {
            const entries = [...current.entries.slice(0, current.index + 1), next];
            return { entries, index: entries.length - 1 };
          }
          const entries = [...current.entries];
          entries[current.index] = next;
          return { entries, index: current.index };
        }),
    }),
    [params],
  );
  return (
    <UrlParamContext.Provider value={service}>
      {children}
      <ButtonAction variant="secondary" label="history back" onClick={() => setHistory((current) => ({ ...current, index: Math.max(0, current.index - 1) }))} />
      <ButtonAction variant="secondary" label="history forward" onClick={() => setHistory((current) => ({ ...current, index: Math.min(current.entries.length - 1, current.index + 1) }))} />
      <VerticalStack role="status" ariaLabel={ADDRESS_LABEL}>
        <Text text={new URLSearchParams(params).toString()} />
      </VerticalStack>
    </UrlParamContext.Provider>
  );
}

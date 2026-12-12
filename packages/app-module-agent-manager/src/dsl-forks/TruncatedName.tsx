import type { ReactNode } from 'react';

/**
 * @fork
 * @upstream TruncatedName
 * @lacks a text span that truncates long folder names with min-width constraint and text overflow
 * @considered Text (does not support inline text truncation with min-w-0 constraint)
 */

interface TruncatedNameProps {
  children: ReactNode;
}

export function TruncatedName({ children }: TruncatedNameProps) {
  return <span className="min-w-0 truncate">{children}</span>;
}

import type { EntryLimits } from '@/dsl-components/detail/deps.js';

/** The limits GET /sessions/:id/log/entry reports (test builder: the page only prints them in "Still shortened"). */
export const LIMITS_OF_ENTRY: EntryLimits = { textChars: 20_000, inputChars: 8192, resultChars: 100_000 };

import type { SessionRowDto } from '#dsl-components/shared.js';

/** The number of live threads of each source session, by lower-cased session id (the dialog of a thread shows the cap before the daemon refuses). */
export function liveThreadCounter(rows: readonly SessionRowDto[]): (sessionId: string) => number {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (row.threadOf !== undefined && row.alive) {
      const source = row.threadOf.sessionId.toLowerCase();
      counts.set(source, (counts.get(source) ?? 0) + 1);
    }
  }
  return (sessionId) => counts.get(sessionId.toLowerCase()) ?? 0;
}

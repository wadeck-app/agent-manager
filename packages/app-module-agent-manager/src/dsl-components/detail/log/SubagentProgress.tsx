import { STATUS_ORDER, describeCounts, type SubagentCounts, type SubagentStatus } from './subagentModel.js';
import { STATUS_LOOK } from '../../../commons/subagentStatusLook.js';
import { ProgressBar } from '../../../dsl-forks/ProgressBar.js';

/** Segments of a bar. Order: running, failed, idle, finished. Not colour alone: the numbers are written next to it. */
export function SubagentProgress({ counts, slim = false }: { counts: SubagentCounts; slim?: boolean }) {
  if (counts.total === 0) {
    return null;
  }
  const segments = STATUS_ORDER.map((status) =>
    counts[status] === 0 ? null : { status, count: counts[status], look: STATUS_LOOK[status] },
  ).filter(Boolean) as Array<{ status: SubagentStatus; count: number; look: (typeof STATUS_LOOK)[SubagentStatus] }>;

  return <ProgressBar segments={segments} total={counts.total} label={describeCounts(counts)} slim={slim} />;
}

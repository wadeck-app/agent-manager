import { CircleHelp } from 'lucide-react';
import type { AgentRow } from './deps.js';
import { Tooltip } from './deps.js';
import { Chip } from '../ui/Chip.js';

/** The text of the chip and of its tooltip: words, never the colour alone. */
const CHIP_TEXT = 'Not proved running';
const MEANING = 'The process of this session exists, but nothing proves it is still the process that wrote the registry file: a reused process id cannot be excluded.';

/** True when the row says "alive" on the pid answer alone because the start-time comparison could not be made. */
export function livenessUnproved(session: Pick<AgentRow, 'alive' | 'livenessCheck'>): boolean {
  return session.alive && session.livenessCheck === 'unknown';
}

/**
 * A small warning chip in the header of the open agent: "Not proved running". Shown only when the liveness check was asked and could not be made; the reason is in
 * the tooltip and read by a screen reader. Nothing for a proved session, nor for one whose check was off.
 */
export function LivenessChip({ session }: { session: AgentRow }) {
  if (!livenessUnproved(session)) {
    return null;
  }
  const detail = session.livenessDetail ?? 'the process start time could not be compared';
  return (
    <Tooltip side="bottom" rows={[{ label: 'Liveness', value: MEANING }, { label: 'Why', value: detail }]} maxWidth="sm">
      <Chip variant="warning" tabIndex={0} data-liveness-unproved="" aria-label={`${CHIP_TEXT}: ${detail}`} icon={<CircleHelp className="h-am-icon-sm w-am-icon-sm" />}>
        {CHIP_TEXT}
      </Chip>
    </Tooltip>
  );
}

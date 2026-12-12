import { Badge } from '@wadeck-app/dsl-ui';
import { ownedStateChip, type ChipTone, type EndedInfo } from '../logic/owned.js';
import type { SessionRowDto } from '../shared.js';

/** Badge variant for each tone of the owned state. */
const TONE_VARIANT: Record<ChipTone, 'danger' | 'warning' | 'info'> = { attention: 'danger', working: 'warning', warning: 'warning', muted: 'info' };

/** Icon name for each tone. */
const TONE_ICON: Record<ChipTone, string> = { attention: 'circle-alert', working: 'loader-circle', warning: 'octagon-alert', muted: 'circle-x' };

/**
 * The owned state of a session as a badge: waiting for permission, interrupted, exited, starting (and running in the header). `compact` (the list rows) leaves
 * out the states the state icon of the row already says. `iconOnly` (the icon-only rows of Groups and Inbox) keeps the icon and moves the label to the accessible name and the tooltip.
 */
export function OwnedStateChip({ session, compact = false, iconOnly = false, ended }: { session: Pick<SessionRowDto, 'launchedBy' | 'ownedState' | 'ownedRawState' | 'registryPending' | 'pendingPermissions'> & { host?: SessionRowDto['host'] }; compact?: boolean; iconOnly?: boolean; ended?: EndedInfo }) {
  const chip = ownedStateChip(session, ended);
  // A list row already says that an agent needs you (the red icon, the reason under the name): its chip only says what the row cannot (several requests wait, or a background session waits in a terminal).
  if (chip === undefined || (compact && (chip.quiet || (chip.tone === 'attention' && session.host !== 'bg' && session.pendingPermissions <= 1)))) {
    return null;
  }

  // Badge icon prop only accepts icon names (strings), not React elements, so spinning loader needs workaround
  // For now: show static icon; spinning state will need separate implementation (fork with Icon spin prop)
  return (
    <Badge
      label={iconOnly ? '' : chip.label}
      icon={TONE_ICON[chip.tone]}
      variant={TONE_VARIANT[chip.tone]}
      ariaLabel={iconOnly ? chip.label : undefined}
      title={iconOnly || compact ? `${chip.label}: ${chip.meaning}` : chip.meaning}
      data={{ 'owned-state': session.ownedState ?? 'unknown' }}
    />
  );
}

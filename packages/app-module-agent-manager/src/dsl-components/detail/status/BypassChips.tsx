import { HorizontalStack, Icon, Text, Tooltip } from '@wadeck-app/dsl-ui';
import type { BypassDto } from '../deps.js';
import { useNow } from '../deps.js';
import { clockTime } from './format.js';

/** The expiry of a bypass counted in time, as a clock time of today; a bypass counted in uses has none. */
function expiry(bypass: BypassDto, now: number): string {
  return bypass.leftMs === undefined ? `${bypass.left} left, counted in uses (no expiry time)` : `expires around ${clockTime(now + bypass.leftMs)} (${bypass.left} left)`;
}

/** The w-guardrails bypasses active for the session, as the status line shows them ("c&p 1h52m"), and a warning chip when the bypass file could not be read. */
export function BypassChips({ bypasses, error }: { bypasses: readonly BypassDto[] | undefined; error: string | undefined }) {
  const now = useNow(30_000);
  return (
    <>
      {(bypasses ?? []).map((bypass) => (
        <Tooltip key={bypass.category} content={`Bypass ${bypass.category}: a guardrail is switched off for this session; ${expiry(bypass, now)}.`}>
          <span tabIndex={0} data-bypass-chip="" aria-label={`Bypass ${bypass.label}, ${bypass.left} left`}>
            <HorizontalStack as="span" gap="gap-1" align="items-center">
              <Icon name="shield-check" aria-hidden="true" size="sm" />
              <Text text={`${bypass.label} `} size="xs">
                <Text text={bypass.left} tabular />
              </Text>
            </HorizontalStack>
          </span>
        </Tooltip>
      ))}
      {error === undefined ? null : (
        <Tooltip content={error}>
          <HorizontalStack as="span" gap="gap-1" align="items-center" data-bypass-warning="" ariaLabel={`Bypass file problem: ${error}`}>
            <Icon name="triangle-alert" aria-hidden="true" size="sm" tone="warning" />
            <Text text="Bypass file unreadable" size="xs" />
          </HorizontalStack>
        </Tooltip>
      )}
    </>
  );
}

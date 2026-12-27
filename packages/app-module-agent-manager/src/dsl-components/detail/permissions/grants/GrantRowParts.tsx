import { Banner, ButtonAction, HorizontalStack, IconButton } from '@wadeck-app/dsl-ui';
import { useState, type ReactNode } from 'react';
import { GUARDRAILS_REVOKE_ENABLED, type CliGrantDto } from '#dsl-components/detail/deps.js';
import { leftOf, type GrantRowData } from './grantModel.js';

/** What a bypass row receives: one bypass, the clock, and the revoke of the panel. */
export interface GrantRowProps {
  grant: GrantRowData;
  now: number;
  busy: boolean;
  /** The PIN-gated revoke of this bypass (true when it went through). */
  onRevoke: (grant: CliGrantDto) => Promise<boolean>;
}

/** The revoke of a row: the icon that asks and the box that confirms. Nothing is sent before "Confirm revoke" (then the PIN dialog of the shell). */
export function useGrantRevoke({ grant, now, busy, onRevoke }: GrantRowProps): { icon: ReactNode; confirmBox: ReactNode } {
  const [confirming, setConfirming] = useState(false);
  // This row's own request: its button is the busy one (the others are only off while any revoke runs).
  const [revoking, setRevoking] = useState(false);
  const revocable = GUARDRAILS_REVOKE_ENABLED && grant.cli !== undefined;
  const expired = leftOf(grant, now).expired;
  const subject = `the ${grant.category} bypass`;
  const run = async (): Promise<void> => {
    setConfirming(false);
    if (grant.cli !== undefined) {
      setRevoking(true);
      try {
        await onRevoke(grant.cli);
      } finally {
        setRevoking(false);
      }
    }
  };
  const icon =
    revocable && !confirming ? (
      <IconButton size="icon-sm" loading={revoking} disabled={expired || busy} icon="trash" aria-label={`Revoke ${subject}`} tooltip={`Revoke ${subject}. You confirm first, then your PIN is asked.`} onClick={() => setConfirming(true)} />
    ) : null;
  const confirmBox = confirming ? (
    <Banner
      variant="warning"
      action={
        <HorizontalStack gap="gap-1.5">
          <ButtonAction variant="danger" size="sm" disabled={expired || busy} label="Confirm revoke" onClick={() => void run()} />
          <ButtonAction variant="secondary" size="sm" label="Cancel" onClick={() => setConfirming(false)} />
        </HorizontalStack>
      }
    >
      {`Revoke ${subject} (${leftOf(grant, now).text})? The guardrail applies again to this session at once.`}
    </Banner>
  ) : null;
  return { icon, confirmBox };
}

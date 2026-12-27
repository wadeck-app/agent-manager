import { Banner, Spinner, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useNow } from '../ui/hooks.js';
import { ResponsiveGrid } from '@/dsl-forks/ResponsiveGrid.js';
import { PageFontRoot } from '@/dsl-forks/PageFontRoot.js';
import { BlockedSessionsSection } from '../guardrails/sections/BlockedSessionsSection.js';
import { DenialsSection } from '../guardrails/sections/DenialsSection.js';
import { GrantsSection } from '../guardrails/sections/GrantsSection.js';
import { RulesSection } from '../guardrails/sections/RulesSection.js';
import { ScanSection } from '../guardrails/sections/ScanSection.js';
import type { DenialReads } from '../guardrails/useGuardrails.js';
import type { ActionRunner } from '../detail/permissions/GuardrailsFeedContext.js';
import { DaemonNotRunning } from '../launch/daemon/DaemonNotRunning.js';
import type { GuardrailsOverviewDto } from '../shared.js';

export interface GuardrailsPageProps {
  /** The runners of the page's `$queries` that read the denial timeline (`$ctx.readDenials`, and `$ctx.readDenialsCommands` for the PIN-gated list with the command texts). Absent: the section says how to wire them. */
  readDenials?: DenialReads['readDenials'];
  readDenialsCommands?: DenialReads['readDenialsCommands'];
  /** `$sources.overview`: the answer of GET /guardrails/overview (the page owns the poll). Absent while loading; an answer with `ok: false` is shown by the page header (its notices button), not here. */
  overview?: GuardrailsOverviewDto | { ok: false; errorText: string };
  /** The runner of the page's `$actions.startDaemon` (`$ctx.startDaemon`): the Start the daemon button shown while the daemon is not running. Absent: the button says how to wire it when pressed. */
  startDaemon?: ActionRunner<void>;
}

/**
 * The Guardrails page (nav "Guardrails", /guardrails), read-only: what the w-guardrails plugin granted, blocked and is configured to do, for the projects of this machine.
 * Everything is read from the plugin's files; nothing here can change them. A file it cannot read or whose shape it does not know is a banner naming the
 * file and what to do, never an empty section. The denial timeline is read on demand through the page's `$queries` (`readDenials`, `readDenialsCommands`).
 *
 * @registryCategory composite
 * @registryTags guardrails bypass denials read-only
 */
export function GuardrailsPage({ overview, readDenials, readDenialsCommands, startDaemon }: GuardrailsPageProps) {
  const now = useNow(1000);
  const failed = overview !== undefined && !overview.ok;
  const data = overview !== undefined && overview.ok ? overview : undefined;
  return (
    // The host wrapper of a custom component gives no margin (the header line touched the first card): the stack pads its own top.
    <PageFontRoot spaced>
      {data === undefined && !failed ? <Spinner size="sm" label="Reading the plugin files..." /> : null}
      {data?.daemonDown === true ? <DaemonNotRunning compact what="scan the folders of the sessions it launched" {...(startDaemon === undefined ? {} : { run: startDaemon })} /> : null}
      {data?.killSwitch.active ? (
        <Banner variant="danger">
          <VerticalStack gap="gap-0">
            <Text text="The guardrails kill switch is ON: every protection is off." weight="semibold" />
            <Text text={`The file ${data.killSwitch.path} exists. Delete it in a terminal (an agent may not) to turn the protection back on.`} />
          </VerticalStack>
        </Banner>
      ) : null}
      {data !== undefined ? (
        <ResponsiveGrid columns={2} gap="gap-3" breakpoint="2xl">
          <GrantsSection grants={data.grants} hiddenEntries={data.hiddenEntries} now={now} scanned={data.projects.length} />
          <BlockedSessionsSection sessions={data.sessions} now={now} />
        </ResponsiveGrid>
      ) : null}
      <DenialsSection reads={{ readDenials, readDenialsCommands }} />
      {data !== undefined ? <RulesSection configs={data.configs} projects={data.projects.length} note={data.rulesNote} /> : null}
      {data !== undefined ? <ScanSection overview={data} /> : null}
    </PageFontRoot>
  );
}

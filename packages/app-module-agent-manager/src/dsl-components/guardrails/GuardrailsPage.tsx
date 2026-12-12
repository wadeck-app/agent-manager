import { Banner, Spinner, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useNow } from '../../commons/hooks.js';
import { BlockedSessionsSection } from './BlockedSessionsSection.js';
import { DenialsSection } from './DenialsSection.js';
import { GrantsSection } from './GrantsSection.js';
import { RulesSection } from './RulesSection.js';
import { ScanSection } from './ScanSection.js';
import type { GuardrailsOverviewDto } from '../shared.js';

/**
 * The Guardrails page (phase 1, read-only): what the w-guardrails plugin granted, blocked and is configured to do, for the projects of this machine.
 * Everything is read from the plugin's files; nothing here can change them. A file it cannot read or whose shape it does not know is a banner naming the
 * file and what to do, never an empty section.
 */
export function GuardrailsPage({ overview, failed = false }: { overview: GuardrailsOverviewDto | undefined; /** The page source answered an error (the notices button of the page header says it): do not claim to be loading. */ failed?: boolean }) {
  const now = useNow(1000);
  const data = overview;
  return (
    // The host wrapper of a custom component gives no margin (the header line touched the first card): the stack pads its own top.
    <VerticalStack gap="gap-3" paddingY="lg">
      {data === undefined && !failed ? <Spinner size="sm" label="Reading the plugin files..." /> : null}
      {data?.killSwitch.active ? (
        <Banner variant="danger">
          <VerticalStack gap="gap-0">
            <Text text="The guardrails kill switch is ON: every protection is off." weight="semibold" />
            <Text text={`The file ${data.killSwitch.path} exists. Delete it in a terminal (an agent may not) to turn the protection back on.`} />
          </VerticalStack>
        </Banner>
      ) : null}
      {data !== undefined ? (
        // Left as is: no dsl-ui layout puts two blocks side by side from the 2xl breakpoint and stacks them below it (HorizontalStack `columns` is a fixed track list, not responsive).
        <div className="grid grid-cols-1 gap-3 2xl:grid-cols-2">
          <GrantsSection grants={data.grants} hiddenEntries={data.hiddenEntries} now={now} scanned={data.projects.length} />
          <BlockedSessionsSection sessions={data.sessions} now={now} />
        </div>
      ) : null}
      <DenialsSection />
      {data !== undefined ? <RulesSection configs={data.configs} projects={data.projects.length} note={data.rulesNote} /> : null}
      {data !== undefined ? <ScanSection overview={data} /> : null}
    </VerticalStack>
  );
}

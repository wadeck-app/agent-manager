import { Banner, Section, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { ProjectConfigDto } from '@/dsl-components/shared.js';
import { Empty } from '../Empty.js';
import { ProjectRules } from './ProjectRules.js';

/**
 * The rules files as written, one block per project that has one. The plugin defaults are NOT shown: they live in the plugin code (request A2 of the study),
 * so the note says it. A malformed file is an error with the parse text: the hook silently ignores such a file.
 */
export function RulesSection({ configs, projects, note }: { configs: readonly ProjectConfigDto[]; projects: number; note: string }) {
  const without = projects - configs.length;
  return (
    <Section id="guardrails-rules" icon="file-text" title="Project rules" count={configs.length}>
      <VerticalStack gap="gap-3" padding="md">
        <Banner variant="info">{note}</Banner>
        {configs.length === 0 ? <Empty title="No project has a rules file" hint="Every scanned project uses the plugin defaults. A project gets rules by adding the file named in the note above." /> : null}
        {configs.map((config) => (
          <ProjectRules key={config.project} config={config} />
        ))}
        {without > 0 ? <Text text={`${without} scanned project(s) have no rules file (plugin defaults apply).`} size="sm" tone="muted" /> : null}
      </VerticalStack>
    </Section>
  );
}

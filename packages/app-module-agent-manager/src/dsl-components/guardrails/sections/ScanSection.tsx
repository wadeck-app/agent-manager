import { Collapsible, HorizontalStack, Section, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { GuardrailsOverviewDto } from '@/dsl-components/shared.js';

/** What was looked at: the sources of the folder list and every folder, so an empty page can be told from a page that looked in the wrong place. */
export function ScanSection({ overview }: { overview: GuardrailsOverviewDto }) {
  return (
    <Section id="guardrails-scan" icon="search" title="Scanned" count={overview.projects.length}>
      <VerticalStack gap="gap-2">
        <VerticalStack as="ul" ariaLabel="Sources of the folder list" gap="gap-1">
          {overview.sourcesText.map((text) => (
            <VerticalStack key={text} as="li" gap="gap-0">
              <Text text={text} size="sm" />
            </VerticalStack>
          ))}
        </VerticalStack>
        <Collapsible title={`${overview.projects.length} project folder(s)`}>
          <VerticalStack as="ul" ariaLabel="Scanned folders" gap="gap-0.5">
            {overview.projects.map((project) => (
              <HorizontalStack key={project.path} as="li" wrap gap="gap-2" align="items-baseline">
                <Text text={project.path} mono wrap="anywhere" />
                <Text text={`${project.sources.join(', ')}${project.hasFiles ? '' : '; no plugin file'}`} size="xs" tone="muted" />
              </HorizontalStack>
            ))}
          </VerticalStack>
        </Collapsible>
        <Text text={`File formats read: version ${overview.formatVersion} (w-guardrails 1.29.0). A file with another shape is reported above, never guessed.`} size="xs" tone="muted" />
      </VerticalStack>
    </Section>
  );
}

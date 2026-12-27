import { Badge, Banner, HorizontalStack, Section, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { ProjectConfigDto } from '@/dsl-components/shared.js';

/** One project's rules file: its state (a malformed file is an error), the warnings, the category decisions, the protected files and the counts. */
export function ProjectRules({ config }: { config: ProjectConfigDto }) {
  return (
    <Section boxed level={3} title={config.project}>
      <VerticalStack gap="gap-2">
        <Text text={config.file} mono wrap="anywhere" size="xs" tone="muted" />
        {config.state === 'malformed' || config.state === 'unreadable' ? (
          <Banner variant="danger">
            {config.state === 'malformed' ? 'The plugin IGNORES this file and uses its defaults. ' : 'This file cannot be read. '}
            {config.errorText} ({config.file})
          </Banner>
        ) : null}
        {config.warnings.length > 0 ? (
          <VerticalStack as="ul" ariaLabel="Warnings" gap="gap-1">
            {config.warnings.map((warning) => (
              <VerticalStack key={warning} as="li" gap="gap-0">
                <Banner variant="warning">{warning}</Banner>
              </VerticalStack>
            ))}
          </VerticalStack>
        ) : null}
        {config.categories.length > 0 ? (
          <HorizontalStack as="ul" ariaLabel="Category decisions" wrap gap="gap-1.5">
            {config.categories.map((category) => (
              <HorizontalStack key={category.name} as="li">
                <Badge label={`${category.name}: ${category.decision}`} tone="subtle" />
              </HorizontalStack>
            ))}
          </HorizontalStack>
        ) : config.state === 'ok' ? (
          <Text text="No category decision in this file." size="sm" tone="muted" />
        ) : null}
        {config.protectedFiles.length > 0 ? (
          <VerticalStack as="ul" ariaLabel="Protected files" gap="gap-0.5">
            {config.protectedFiles.map((item) => (
              <HorizontalStack key={`${item.glob}|${item.decision}`} as="li" wrap gap="gap-2" align="items-baseline">
                <Text text={item.glob} mono wrap="anywhere" />
                <Text text={item.decision} size="sm" tone="muted" />
              </HorizontalStack>
            ))}
          </VerticalStack>
        ) : null}
        {config.state === 'ok' ? <Text text={`${config.categoryMessages} custom message(s), ${config.hasSecrets ? 'a secrets block is configured' : 'no secrets block'}.`} size="xs" tone="muted" /> : null}
      </VerticalStack>
    </Section>
  );
}

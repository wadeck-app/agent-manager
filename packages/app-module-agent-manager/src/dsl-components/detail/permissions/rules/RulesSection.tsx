import { Banner, Collapsible, DataTable, HorizontalStack, Icon, Text, VerticalStack, type TableColumn } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { decisionWords, sourceWords, type RuleCategoryDto } from '#dsl-components/detail/deps.js';
import type { RulesState } from './useSessionRules.js';

type RuleRow = { key: string; rule: RuleCategoryDto };

const COLUMNS: TableColumn<RuleRow>[] = [
  { key: 'category', label: 'Category', render: (row) => row.rule.name },
  { key: 'decision', label: 'Now', render: (row) => decisionWords(row.rule.decision) },
  { key: 'source', label: 'Source', muted: true, render: (row) => sourceWords(row.rule.source) },
  { key: 'bypass', label: 'Bypass', render: (row) => <Text text={row.rule.bypassable ? 'bypassable' : 'no bypass'} tone={row.rule.bypassable ? 'default' : 'muted'} /> },
];

/**
 * The rules of the plugin for the folder of the session, collapsed by default: each category with what it does now (denied, asks, allowed), where that comes from
 * (default, config, hardcoded) and whether a bypass can lift it. A configuration error the plugin reports is a notice that stays visible while the section is
 * collapsed: the rules shown are then not what the user wrote.
 */
export function RulesSection({ rules }: { rules: RulesState }) {
  const [open, setOpen] = useState(false);
  const count = rules.kind === 'ok' ? rules.data.categories.length : 0;
  const summary = rules.kind === 'loading' ? 'reading...' : rules.kind === 'error' ? 'could not be read' : String(count);
  return (
    <VerticalStack as="section" ariaLabel="Rules" gap="gap-1">
      {rules.kind === 'ok' && rules.data.configError !== '' ? (
        <Banner variant="warning">
          {`The guardrails configuration of this folder has an error: ${rules.data.configError}${rules.data.configPath === '' ? '' : ` (file: ${rules.data.configPath})`}. Fix the file, then refresh: the rules below may not be what you wrote.`}
        </Banner>
      ) : null}
      <Collapsible
        open={open}
        onOpenChange={setOpen}
        header={
          <HorizontalStack as="span" gap="gap-1.5" align="items-center">
            <Icon name="list-checks" />
            <Text text="Rules" size="xs" weight="medium" />
            <Text text={summary} size="xs" tone="muted" tabular />
          </HorizontalStack>
        }
      >
        <VerticalStack gap="gap-1">
          {rules.kind === 'loading' ? <Text text="Reading the rules from the plugin..." size="xs" tone="muted" /> : null}
          {rules.kind === 'error' ? <Text text={`The rules could not be read from the plugin: ${rules.text}`} size="xs" tone="warning" wrap="words" /> : null}
          {rules.kind === 'ok' ? (
            <>
              {rules.data.cwdNote === '' ? null : <Text text={rules.data.cwdNote} size="xs" tone="muted" wrap="words" />}
              <DataTable rows={rules.data.categories.map((rule) => ({ key: rule.name, rule }))} columns={COLUMNS} rowKey="key" emptyMessage="The plugin lists no category for this folder." />
            </>
          ) : null}
        </VerticalStack>
      </Collapsible>
    </VerticalStack>
  );
}

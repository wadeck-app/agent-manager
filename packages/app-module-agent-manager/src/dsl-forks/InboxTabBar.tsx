/**
 * @fork
 * @upstream TabBar
 * @lacks underline-on-active styling and dynamic badge tone based on needs-you count
 * @considered Tabs
 */

import React from 'react';
import { HorizontalStack, Badge, Text } from '@wadeck-app/dsl-ui';
import { RowButton } from './RowButton.js';

export interface InboxTabBarProps {
  tabs: ReadonlyArray<{ id: string; label: string }>;
  counts: Record<string, number>;
  currentTab: string;
  onTabChange: (tabId: string) => void;
  onTabKeys: (event: React.KeyboardEvent<HTMLDivElement>) => void;
}

export function InboxTabBar({ tabs, counts, currentTab, onTabChange, onTabKeys }: InboxTabBarProps) {
  return (
    <div role="tablist" aria-label="Inbox" onKeyDown={onTabKeys} data-inbox-tabs="">
      <HorizontalStack gap="gap-0" wrap>
        {tabs.map((entry) => {
          const active = entry.id === currentTab;
          const isNeedsYouTab = entry.id === 'needs-you';
          const hasNeedsYouCount = isNeedsYouTab && counts['needs-you'] > 0;
          return (
            <RowButton
              key={entry.id}
              role="tab"
              id={`inbox-tab-${entry.id}`}
              aria-selected={active}
              aria-controls="inbox-panel"
              tabIndex={active ? 0 : -1}
              onClick={() => onTabChange(entry.id)}
              className={`flex min-w-0 flex-auto flex-wrap items-center justify-center gap-x-1 ${active ? 'border-b-2 border-primary font-medium text-content' : 'border-b-2 border-transparent text-muted hover:text-content'} px-1 py-1.5 text-sm`}
            >
              <HorizontalStack gap="gap-1" justify="justify-center" align="items-center">
                <Text text={entry.label} size="sm" />
                <Badge
                  label={String(counts[entry.id])}
                  variant={hasNeedsYouCount ? 'danger' : counts[entry.id] === 0 ? 'default' : 'default'}
                  size="xs"
                  tone={hasNeedsYouCount ? 'solid' : counts[entry.id] === 0 ? 'subtle' : 'subtle'}
                />
              </HorizontalStack>
            </RowButton>
          );
        })}
      </HorizontalStack>
    </div>
  );
}

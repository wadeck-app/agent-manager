import { IconButton, RadioGroup, Text, VerticalStack, HorizontalStack } from '@wadeck-app/dsl-ui';
import { useState, type KeyboardEvent } from 'react';
import { MODE_LABEL, MODES, type ModeId } from '../shared.js';
import type { TreeExpansion, TreeGrouping, ViewOptions } from '../logic/viewOptions.js';
import { PanelPopover } from '../ui/PanelPopover.js';
import { OptionToggle } from './OptionToggle.js';
import { ChatLayoutChoices } from '../ui/ChatLayoutChoices.js';
import { RowLookSection } from './RowLookSection.js';
import { ModeRadioItem } from '../../dsl-forks/ModeRadioItem.js';
import { ListLayoutPanelFork } from '../../dsl-forks/ListLayoutPanelFork.js';

const MODE_ICON: Record<ModeId, string> = { tree: 'list', groups: 'layout-list', inbox: 'list', custom: 'layout-grid' };

const MODE_HINT: Record<ModeId, string> = {
  tree: 'Agents under their working directory, sub-agents nested',
  groups: 'Agents by state: Needs you, Done, Working, Idle',
  inbox: 'What needs you first, in tabs',
  custom: 'Every agent inside your own groups (Herdr style), ungrouped ones last',
};

export interface ListLayoutMenuProps {
  mode: ModeId;
  onMode: (mode: ModeId) => void;
  options: ViewOptions;
  onOptions: (next: ViewOptions) => void;
}

/**
 * The ONE configuration control of the list, behind ONE fixed icon (it never changes with the mode: the current layout is the checked item inside). The popup has
 * three sections, with a divider and a title each (the last one, "Rows", is the look of the state of the rows, see RowLookSection; it scrolls with the popup): "Layout" (how to list the agents: Tree, Groups, Inbox, Custom) and "View" (the options of that layout, remembered
 * per layout). Layout: the focus enters on the current one; arrows, Home and End move it, Enter or Space picks and closes, Escape closes with the focus back on the
 * button. The mode is in the URL (?mode=) and remembered, see logic/mode.ts. View: Tree has grouping and expansion, Tree and Custom the sub-agents, Groups the
 * last activity line, Inbox auto-next (off by default: it can be disturbing, so it says what it does). The text size and the shortcuts are not list options:
 * they keep their own buttons in the toolbar.
 */
export function ListLayoutMenu({ mode, onMode, options, onOptions }: ListLayoutMenuProps) {
  const [open, setOpen] = useState(false);
  const tree = options.tree;
  const setTree = (patch: Partial<{ grouping: TreeGrouping; expansion: TreeExpansion }>): void => onOptions({ ...options, tree: { ...tree, ...patch } });

  const pick = (next: ModeId): void => {
    onMode(next);
    setOpen(false);
  };
  const onItemKeyDown = (event: KeyboardEvent<HTMLButtonElement>, id: ModeId): void => {
    const index = MODES.indexOf(id);
    const target =
      event.key === 'ArrowDown' || event.key === 'ArrowRight'
        ? MODES[(index + 1) % MODES.length]
        : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
          ? MODES[(index - 1 + MODES.length) % MODES.length]
          : event.key === 'Home'
            ? MODES[0]
            : event.key === 'End'
              ? MODES[MODES.length - 1]
              : undefined;
    if (target !== undefined) {
      event.preventDefault();
      document.getElementById(`agents-mode-${target}`)?.focus();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      pick(id);
      return;
    }
    // Tab leaves the layout list for the options below: the popup stays open (it holds controls after the list).
  };

  const trigger = (
    <IconButton
      size="icon-xs"
      variant={open ? 'neutral' : 'ghost'}
      aria-label="List layout and view options"
      aria-haspopup="dialog"
      aria-expanded={open}
      onKeyDown={(event) => {
        if (event.key === 'ArrowDown' && !open) {
          event.preventDefault();
          setOpen(true);
        }
      }}
      icon="layout-list"
    />
  );

  return (
    <HorizontalStack>
      <PanelPopover trigger={trigger} open={open} onOpenChange={setOpen} label="List layout and view options" focusOnOpen='[role="radio"][aria-checked="true"]' className="">
        <ListLayoutPanelFork>
          <VerticalStack gap="gap-0.5">
            <Text text="Layout" tone="muted" size="xs" weight="semibold" data={{ 'section-title': 'true' }} />
            <VerticalStack role="group" ariaLabel="Layout" gap="gap-0.5">
              {MODES.map((id) => {
                const iconName = MODE_ICON[id];
                const active = id === mode;
                return (
                  <ModeRadioItem
                    key={id}
                    id={`agents-mode-${id}`}
                    iconName={iconName}
                    name={MODE_LABEL[id]}
                    hint={MODE_HINT[id]}
                    active={active}
                    onClick={() => pick(id)}
                    onKeyDown={(event) => onItemKeyDown(event, id)}
                  />
                );
              })}
            </VerticalStack>
          </VerticalStack>
          <VerticalStack gap="gap-2" data-section="view">
            <Text text="View" tone="muted" size="xs" weight="semibold" data={{ 'section-title': 'true' }} />
            <Text text={`Options of the ${MODE_LABEL[mode]} layout`} tone="muted" size="xs" />
            {mode === 'tree' ? (
              <>
                <RadioGroup
                  label="Grouping"
                  value={tree.grouping}
                  onChange={(grouping) => {
                    if (grouping === 'workspace' || grouping === 'none') {
                      setTree({ grouping });
                    }
                  }}
                  options={[
                    { value: 'workspace', label: 'By workspace', description: 'Working directories as parents' },
                    { value: 'none', label: 'None', description: 'One flat list of agents, sub-agents nested' },
                  ]}
                />
                <RadioGroup
                  label="Expansion"
                  value={tree.expansion}
                  onChange={(expansion) => {
                    if (expansion === 'all' || expansion === 'attention') {
                      setTree({ expansion });
                    }
                  }}
                  options={[
                    { value: 'all', label: 'All expanded', description: 'Sub-agents load when you open an agent' },
                    { value: 'attention', label: 'Only what needs attention', description: 'Needs you, Done and unknown status stay open' },
                  ]}
                />
              </>
            ) : null}
            {mode === 'tree' || mode === 'custom' ? (
              <OptionToggle checked={options.subagents.show} onToggle={(show) => onOptions({ ...options, subagents: { show } })} label="Show sub-agents under each agent" hint="Off: the sub-agents of an agent are listed in the right panel of the open agent (Sub-agents tab)" />
            ) : null}
            {mode === 'groups' ? (
              <OptionToggle checked={options.groups.preview} onToggle={(preview) => onOptions({ ...options, groups: { preview } })} label="Show the last activity" hint="A second line with why it needs you or what it did last" />
            ) : null}
            {mode === 'custom' ? <Text text="The order and the colors are set per group, with the Group settings button of its header." tone="muted" size="xs" /> : null}
            {mode === 'inbox' ? (
              <OptionToggle checked={options.inbox.autoNext} onToggle={(autoNext) => onOptions({ ...options, inbox: { autoNext } })} label="Open the next agent after a reply" hint="When the agent you are on stops needing you, the next one that does opens by itself" />
            ) : null}
          </VerticalStack>
          <VerticalStack gap="gap-1" data-section="chat">
            <Text text="Chat" tone="muted" size="xs" weight="semibold" data={{ 'section-title': 'true' }} />
            <Text text="How the messages of the conversation are drawn in the log of the open agent." tone="muted" size="xs" />
            <ChatLayoutChoices name="list-chat-layout" />
          </VerticalStack>
          <RowLookSection />
        </ListLayoutPanelFork>
      </PanelPopover>
    </HorizontalStack>
  );
}

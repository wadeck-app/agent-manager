import { CompactSelect, IconButton, ButtonAction, VerticalStack, Text } from '@wadeck-app/dsl-ui';
import { DensityChoices } from '../ui/DensityChoices.js';
import { ShortcutsHelp } from '../ui/ShortcutsHelp.js';
import { PanelPopover } from '../ui/PanelPopover.js';
import { MoreMenuStructure } from '@/dsl-forks/MoreMenuStructure.js';
import { MoreMenuSection } from '@/dsl-forks/MoreMenuSection.js';
import { useState } from 'react';

export interface MoreMenuProps {
  /** The sentence about the sessions in the list ("22 sessions, 3 ended hidden"): the count has no room in the toolbar of a narrow screen. */
  countText: string;
  show: 'alive' | 'all';
  onShow: (show: 'alive' | 'all') => void;
  helpOpen: boolean;
  onHelpOpenChange: (open: boolean) => void;
}

/**
 * The overflow menu of the toolbar on a narrow screen (under 640 px, where the trail slot is about 190 px wide): one icon button that holds what has no room as a
 * button of its own: the number of sessions, which sessions to show, the text size and the keyboard shortcuts. The shortcut panel stays rendered next to the button
 * (it is also opened by the ? key) and the menu closes when it opens. Escape or a click outside closes the menu and the focus goes back to its button.
 */
export function MoreMenu({ countText, show, onShow, helpOpen, onHelpOpenChange }: MoreMenuProps) {
  const [open, setOpen] = useState(false);
  const trigger = (
    <IconButton
      size="icon-xs"
      variant={open ? 'neutral' : 'ghost'}
      aria-label="More options"
      tooltip={countText}
      aria-haspopup="dialog"
      aria-expanded={open}
      icon="ellipsis-vertical"
    />
  );
  return (
    <MoreMenuStructure>
      <ShortcutsHelp open={helpOpen} onOpenChange={onHelpOpenChange} hideButton />
      <PanelPopover trigger={trigger} open={open} onOpenChange={setOpen} label="More options" focusOnOpen="select" align="end" width="viewport" maxHeight="screen" padded="sm">
        <VerticalStack gap="gap-2">
          <Text text={countText} tone="muted" size="sm" live />
          <CompactSelect
            ariaLabel="Sessions to show"
            size="sm"
            value={show}
            onChange={(next) => onShow(next === 'all' ? 'all' : 'alive')}
            options={[
              { value: 'alive', label: 'Alive' },
              { value: 'all', label: 'Alive + ended' },
            ]}
          />
          <VerticalStack gap="gap-1" padding="sm">
            <Text text="Text size" tone="muted" size="xs" weight="semibold" />
            <DensityChoices />
          </VerticalStack>
          <MoreMenuSection>
            <ButtonAction
              label="Keyboard shortcuts"
              icon="keyboard"
              variant="ghost"
              size="sm"
              onClick={() => {
                setOpen(false);
                onHelpOpenChange(true);
              }}
            />
          </MoreMenuSection>
        </VerticalStack>
      </PanelPopover>
    </MoreMenuStructure>
  );
}

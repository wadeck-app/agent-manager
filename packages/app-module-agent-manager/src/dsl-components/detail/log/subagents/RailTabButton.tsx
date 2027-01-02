import { IconButton } from '@wadeck-app/dsl-ui';

/** A tab of the open rail: an icon button, pressed when its panel is the one shown, with an optional count on its corner. */
export function RailTabButton({ active, label, icon, badge, onClick }: { active: boolean; label: string; icon: string; badge?: number | undefined; onClick: () => void }) {
  return <IconButton aria-label={label} pressed={active} onClick={onClick} icon={icon} {...(badge === undefined ? {} : { badge })} />;
}

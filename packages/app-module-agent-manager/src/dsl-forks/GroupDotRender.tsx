/**
 * @fork
 * @upstream ColoredDot
 * @lacks 'a component that displays a small circular dot with an arbitrary hue color (not limited to predefined tones) while keeping the colour from being the only signal (aria-label for the colour name)'
 * @considered Badge, Icon
 */

import type { GroupColor } from '../dsl-components/shared.js';

const HUE_MAP: Record<GroupColor | 'none', { label: string; hueValue: number }> = {
  blue: { label: 'Blue', hueValue: 220 },
  green: { label: 'Green', hueValue: 120 },
  yellow: { label: 'Yellow', hueValue: 60 },
  orange: { label: 'Orange', hueValue: 30 },
  red: { label: 'Red', hueValue: 0 },
  purple: { label: 'Purple', hueValue: 280 },
  cyan: { label: 'Cyan', hueValue: 180 },
  gray: { label: 'Gray', hueValue: 0 },
  none: { label: 'No color', hueValue: 0 },
};

const COLOR_CLASS: Record<GroupColor | 'none', string> = {
  blue: 'bg-hue-blue',
  green: 'bg-hue-green',
  yellow: 'bg-hue-yellow',
  orange: 'bg-hue-orange',
  red: 'bg-hue-red',
  purple: 'bg-hue-purple',
  cyan: 'bg-hue-cyan',
  gray: 'bg-muted',
  none: 'bg-border',
};

export interface GroupDotRenderProps {
  color: GroupColor | null;
}

/** Renders a small circular dot with a group color, the color name as an accessible text alternative. */
export function GroupDotRender({ color }: GroupDotRenderProps) {
  const { label } = HUE_MAP[color ?? 'none'];
  const colorClass = COLOR_CLASS[color ?? 'none'];

  return (
    <span
      role="img"
      aria-label={label}
      className={`inline-block h-am-dot w-am-dot shrink-0 rounded-full ${colorClass}`}
    />
  );
}

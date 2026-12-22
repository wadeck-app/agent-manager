/**
 * @fork
 * @upstream MarkSlot
 * @lacks an absolutely placed mark inside a track, by a CSS length for its top (a tick of the scrollbar stripe that takes the pointer and carries its own tooltip, the band of the visible part); no dsl-ui layout takes an offset, and a Tooltip around an absolute child would anchor at the top of the track
 * @considered VerticalStack, Tooltip
 */
import { Tooltip, type TooltipRow } from '@wadeck-app/dsl-ui';

interface BaseProps {
  /** Distance from the top of the track, as a CSS length ("12px", "30%"). */
  top: string;
}

export interface TickProps extends BaseProps {
  look: 'tick';
  /** The key of the message the mark stands for. */
  markKey: string;
  /** Click on the mark. */
  onPick: () => void;
  /** What the tooltip card says about the mark (labelled rows). */
  tip: TooltipRow[];
  /** The colour class of the drawn mark (a theme token class written in full); the primary colour without it. */
  barClass?: string;
}

export interface BandProps extends BaseProps {
  look: 'band';
  /** Height as a CSS length. */
  height: string;
}

export type MarkSlotProps = TickProps | BandProps;

// The target is bigger than the drawn mark (taller, and wider to its left), and centred on `top`. It takes the pointer: the strip around it does not.
const TICK_TARGET = 'absolute right-0 flex h-3 w-6 -translate-y-1/2 cursor-pointer';
// The anchor of the tooltip is the whole target: the card opens next to the mark.
const TICK_ANCHOR = 'size-full items-center justify-end';
// The drawn mark reaches left of the 0.5rem track of the scrollbar.
const TICK_DRAWN = 'h-0.5 w-4';
const BAND = 'absolute inset-x-0 bg-muted-bg opacity-70';

export function MarkSlot(props: MarkSlotProps) {
  if (props.look === 'band') {
    return <div data-mark-look="band" style={{ top: props.top, height: props.height }} className={BAND} />;
  }
  // The tooltip is not a description: the marks are not reachable by keyboard (F2 steps instead), and the message text would be repeated in the page once per mark.
  return (
    <div data-mark-key={props.markKey} data-mark-look="tick" onClick={props.onPick} style={{ top: props.top, pointerEvents: 'auto' }} className={TICK_TARGET}>
      <Tooltip rows={props.tip} side="left" maxWidth="sm" describe={false} className={TICK_ANCHOR}>
        <div className={`${TICK_DRAWN} ${props.barClass ?? 'bg-primary'}`} />
      </Tooltip>
    </div>
  );
}

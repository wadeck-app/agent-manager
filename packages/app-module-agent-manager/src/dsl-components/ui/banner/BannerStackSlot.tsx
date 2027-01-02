import { useContext } from 'react';
import { VerticalStack } from '@wadeck-app/dsl-ui';
import { BannerStackBody } from './BannerStackBody.js';
import { VARIANT_RANK, ViewContext } from './bannerStackKit.js';

/** Where the one banner is drawn (nothing when no message is registered): put it where it must sit in the layout, below the provider. */
export function BannerStackSlot() {
  const stack = useContext(ViewContext);
  if (stack === null) {
    return null;
  }
  const entries = Object.entries(stack.items).sort((x, y) => VARIANT_RANK[x[1].variant] - VARIANT_RANK[y[1].variant]);
  const first = entries[0];
  if (first === undefined) {
    return null;
  }
  return (
    <VerticalStack data-banner-stack="">
      <BannerStackBody entries={entries} first={first} open={stack.open} onToggle={stack.toggle} run={stack.run} />
    </VerticalStack>
  );
}

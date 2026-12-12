/**
 * @fork
 * @upstream ScrollReserveContainer
 * @lacks 'a container that reserves padding based on a CSS variable for dynamic overlays positioned absolutely'
 * @considered VerticalStack
 */
import { VerticalStack, type VerticalStackProps } from '@wadeck-app/dsl-ui';
import React from 'react';

export interface DetailReserveProps extends Omit<VerticalStackProps, 'paddingBottom'> {
  children: React.ReactNode;
}

export function DetailReserve({ children, ...rest }: DetailReserveProps) {
  return (
    <VerticalStack fill {...rest} data-detail-reserve="">
      <div style={{ paddingBottom: 'var(--batch-popup-reserve, 0px)' }} className="flex min-h-0 flex-1 flex-col">
        {children}
      </div>
    </VerticalStack>
  );
}

/**
 * @fork
 * @upstream ScrollList
 * @lacks 'a flex column container with max-width, centered, and gap support; row animations with pulse and rounded corners'
 * @considered VerticalStack
 */

import React from 'react';


interface LogRowListWrapperProps {
  gap: string;
  children: React.ReactNode;
}

export function LogRowListWrapper({ gap, children }: LogRowListWrapperProps) {
  return (
    <div className={`mx-auto flex w-full max-w-am-log flex-col ${gap}`}>
      {children}
    </div>
  );
}

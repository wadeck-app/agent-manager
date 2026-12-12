/**
 * @fork
 * @upstream TooltipFieldWrapper
 * @lacks a wrapper that makes FieldSelect full-width and shows a tooltip hint instead of description text
 * @considered Tooltip, Box
 */

import { Tooltip } from '@wadeck-app/dsl-ui';

interface ToolFieldTooltipWrapperProps {
  content: string;
  children: React.ReactNode;
  dataAttr?: string;
}

export function ToolFieldTooltipWrapper({ content, children, dataAttr }: ToolFieldTooltipWrapperProps) {
  return (
    <Tooltip className="fill-current" content={content}>
      <span data-tip-fill="" {...(dataAttr && { [dataAttr]: '' })} className="block w-full">
        {children}
      </span>
    </Tooltip>
  );
}

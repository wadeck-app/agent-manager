/**
 * @fork
 * @upstream PendingButtonDisplay
 * @lacks a dsl-ui component that renders an action button with a status region showing time and result text, since ButtonAction has no slot for persistent result feedback
 * @considered ButtonAction, HorizontalStack, Text
 */
import { ButtonAction, HorizontalStack, Text } from '@wadeck-app/dsl-ui';
import type { ReactNode } from 'react';

export function PendingButtonFork({
  resultLine,
  icon,
  label,
  loading,
  onClick,
}: {
  resultLine: string | undefined;
  icon?: ReactNode;
  label: string;
  loading: boolean;
  onClick: () => void;
}) {
  return (
    <HorizontalStack gap="gap-2" justify="justify-end" wrap>
      {resultLine === undefined ? null : (
        <Text text={resultLine} size="xs" data={{ 'action-result': '' }} live />
      )}
      <ButtonAction variant="secondary" size="sm" icon={icon} label={label} loading={loading} onClick={onClick} />
    </HorizontalStack>
  );
}

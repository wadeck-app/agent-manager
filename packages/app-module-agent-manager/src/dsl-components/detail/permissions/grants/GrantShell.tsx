import { VerticalStack } from '@wadeck-app/dsl-ui';
import type { ReactNode } from 'react';
import type { GrantRowData } from './grantModel.js';

/** The `<li>` of a row: the marker the tests read (data-cli-grant when the admin CLI listed it, data-grant for the plugin files), and the confirmation under the row. */
export function GrantShell({ grant, children, confirmBox }: { grant: GrantRowData; children: ReactNode; confirmBox: ReactNode }) {
  const marker = grant.cli === undefined ? { 'data-grant': grant.id } : { 'data-cli-grant': grant.id };
  return (
    <VerticalStack as="li" gap="gap-0" data-grant-row="" {...marker}>
      {children}
      {confirmBox}
    </VerticalStack>
  );
}

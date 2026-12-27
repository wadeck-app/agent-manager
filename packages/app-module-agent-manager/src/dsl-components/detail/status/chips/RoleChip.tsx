import { Icon, Tooltip } from '@/dsl-components/detail/deps.js';
import { RoleChipDisplay } from '@/dsl-forks/detail/RoleChipDisplay.js';

const ERROR_PREFIX = '!role-err:';

/** The role of the session (the file the role skills write). A broken role file ('!role-err:<cause>') is shown as an error with its cause, never as a role. */
export function RoleChip({ role }: { role: string }) {
  if (role.startsWith(ERROR_PREFIX)) {
    const cause = role.slice(ERROR_PREFIX.length).trim();
    return (
      <Tooltip content={`The role file of this session is broken: ${cause === '' ? 'no cause given' : cause}. Fix or recreate it with the role skill.`}>
        <RoleChipDisplay ariaLabel={`Role error: ${cause}`} isError>
          <Icon name="triangle-alert" aria-hidden="true" size="xs" />
          Role error
        </RoleChipDisplay>
      </Tooltip>
    );
  }
  return (
    <Tooltip content="The role of this session (from its role file).">
      <RoleChipDisplay ariaLabel={`Role ${role}`} isError={false}>
        <Icon name="user-cog" aria-hidden="true" size="xs" />
        {role}
      </RoleChipDisplay>
    </Tooltip>
  );
}

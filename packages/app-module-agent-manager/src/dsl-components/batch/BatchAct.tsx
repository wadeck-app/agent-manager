import { IconButton } from '@wadeck-app/dsl-ui';

/** An icon button (a dsl-ui icon name) with its name as tooltip; `off` is the reason it cannot be used (the button shows it as its tooltip while it is off). */
export function BatchAct({ label, icon, onClick, off }: { label: string; icon: string; onClick?: () => void; off?: string }) {
  return <IconButton size="icon-sm" aria-label={label} icon={icon} {...(onClick === undefined ? {} : { onClick })} {...(off === undefined ? {} : { disabled: true, disabledReason: off, tooltip: false as const })} />;
}

import { GuardrailsPageBody } from '../guardrails/GuardrailsPage.js';
import type { DenialReads } from '../guardrails/useGuardrails.js';
import type { GuardrailsOverviewDto } from '../shared.js';

export interface GuardrailsPageProps {
  /** The runners of the page's `$queries` that read the denial timeline (`$ctx.readDenials`, and `$ctx.readDenialsCommands` for the PIN-gated list with the command texts). Absent: the section says how to wire them. */
  readDenials?: DenialReads['readDenials'];
  readDenialsCommands?: DenialReads['readDenialsCommands'];
  /** `$sources.overview`: the answer of GET /guardrails/overview (the page owns the poll). Absent while loading; an answer with `ok: false` is shown by the page, not here. */
  overview?: GuardrailsOverviewDto | { ok: false; errorText: string };
}

/**
 * The Guardrails page body (nav "Guardrails", /guardrails): the bypasses the w-guardrails plugin granted, the sessions it blocked, the rules files, the
 * newest denials. Read-only. The overview comes from the page source; the denial timeline is read on demand through the page's `$queries` (`readDenials`, `readDenialsCommands`).
 *
 * @registryCategory composite
 * @registryTags guardrails bypass denials read-only
 */
export function GuardrailsPage({ overview, readDenials, readDenialsCommands }: GuardrailsPageProps) {
  return <GuardrailsPageBody overview={overview !== undefined && overview.ok ? overview : undefined} failed={overview !== undefined && !overview.ok} reads={{ readDenials, readDenialsCommands }} />;
}

import { PageHeader } from '@wadeck-app/dsl-ui';
import { guardrailsNoticesOf, registryNotices } from '../logic/notices.js';
import type { GuardrailsOverviewDto } from '../shared.js';
import { NoticesButton } from '../ui/banner/Notices.js';

export interface PageTitleProps {
  /** The one h1 of the page. */
  title: string;
  /** One sentence under it. Absent: none. */
  subtitle?: string;
  /** `$sources.sessions.errorText`: the registry could not be listed (the answer is `ok: false`, answered as data). Empty or absent: none. */
  errorText?: string;
  /** `$sources.sessions.unreadableText`: registry files that could not be read (their sessions are not shown). Empty or absent: none. */
  unreadableText?: string;
  /** `$sources.overview` of the Guardrails page: its problems (or its failure) become notices. Absent while loading. */
  guardrails?: GuardrailsOverviewDto | { ok: false; errorText: string };
}

/**
 * The title of a page of this module (Table, Guardrails) at the size of the Agents page title (16 px, semibold), so the pages of one module do not open with
 * a 24 px heading next to a 16 px one. The base PageHeader has only the 24 px page size, and a 16 px section size that is an h2 without a sentence. The
 * problems of the page are behind a notices button at the right end of the title line (nothing is drawn when there are none).
 *
 * @registryCategory atomic
 * @registryTags header title notices
 */
export function PageTitle({ title, subtitle, errorText, unreadableText, guardrails }: PageTitleProps) {
  const items = [...registryNotices({ errorText: errorText ?? '', unreadableText: unreadableText ?? '' }), ...guardrailsNoticesOf(guardrails)];
  return (
    <PageHeader
      title={title}
      subtitle={subtitle}
      size="sm"
      level={1}
      placement="page"
      headerActions={<NoticesButton items={items} />}
    />
  );
}

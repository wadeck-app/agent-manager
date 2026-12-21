/**
 * Response types of the `$type: http` sources of the views (`response: <Name>` in src/dsl-views/*.yaml). `app-core-cli check` compiles the props bound to
 * `$sources.<key>...` against them. Only re-exports: each type is declared in the backend, next to the route that sends it (the route `satisfies` it), so the
 * route and the view share one type. A new source type is declared in src/backend first.
 *
 * Every source of the views passes `inlineErrors: 'true'`: a failing GET is answered 200 as data by backend/routeKit.ts `inline()` (`InlineFailure`), so each
 * union ends with it.
 */
export type { InlineFailure } from '../backend/routeKit.js';
export type { SessionsSourceResponse, SummaryResponse } from '../backend/sessionsRoutes.js';
export type { GuardrailsOverviewResponse } from '../backend/guardrailsRoutes.js';
export type { SessionGrantsResponse } from '../backend/guardrailsGrantsRoutes.js';
export type { SessionRulesResponse } from '../backend/guardrailsAddRoutes.js';
export type { BackgroundTasksSourceResponse } from '../backend/backgroundRoute.js';
export type { ModelsSourceResponse, OwnedSourceResponse } from '../backend/ownedRoutes.js';

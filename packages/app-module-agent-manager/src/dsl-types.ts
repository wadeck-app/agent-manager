// violations-suppress: app-module/source-layout app-core-cli check reads the response types of the views from src/dsl-types.ts, this exact path
/**
 * Response types of the `$type: http` sources of the views (`response: <Name>` in src/dsl-views/*.yaml). `app-core-cli check` compiles the props bound to
 * `$sources.<key>...` against them. Each type is the JSON the route really sends, read from the handler (backend/*Routes.ts), not a wish.
 *
 * Every source of the views passes `inlineErrors: 'true'`: a failing GET (unexpected error, bad request) is then answered 200 as data by backend/routeKit.ts
 * `inline()` (`InlineFailure`), so each union below ends with it.
 */
import type { ApiError, BackgroundTasksResponse, ModelsResponse, OwnedListResponse, SessionsOk } from './commons/api.js';
import type { GuardrailsOverviewDto, SessionGrantsDto, SessionRulesDto } from './commons/guardrails.js';

/** A failed GET of a source called with `inlineErrors=true` (routeKit.ts `inline`): the error body plus `ok: false`, `failed`, `httpStatus` and the one-line `errorText`. */
export interface InlineFailure {
  ok: false;
  failed: true;
  httpStatus: number;
  errorText: string;
  /** Body of the failure: a machine code ('BAD_REQUEST', 'INTERNAL'), or the nested error object of the log and reply routes. */
  error: string | ApiError;
  message?: string;
  hint?: string;
}

/** The registry row counts of GET /sessions (`summary`) and GET /summary (`backend/present.ts` `Summary`). */
export interface SessionCountsDto {
  busy: number;
  idle: number;
  other: number;
  /** Alive sessions: busy + idle + other. */
  alive: number;
  /** Sessions whose process is gone but whose registry file is still there. */
  dead: number;
}

/** GET /sessions when the registry was read: `SessionsOk` plus the fields the route adds (sessionsRoutes.ts). */
export interface SessionsListOk extends SessionsOk {
  /** The registry folder that was read. */
  dir: string;
  /** Highest Claude Code version among the sessions; absent when none reports one. */
  latestVersion?: string;
  /** Why the guardrails chips are missing; empty when they are fine. */
  guardrailsErrorText: string;
  /** One line about `hiddenDead`, empty when none. */
  hiddenText: string;
  summary: SessionCountsDto;
}

/** GET /sessions when the registry cannot be read (HTTP 200, `ok: false`, no list). */
export interface SessionsRegistryFailed {
  ok: false;
  show: 'alive' | 'all';
  dir: string;
  generatedAt: string;
  sessions: [];
  customGroups: [];
  userStateError: '';
  unreadable: [];
  error: ApiError;
  /** message and hint in one line. */
  errorText: string;
  summary: null;
}

export type SessionsSourceResponse = SessionsListOk | SessionsRegistryFailed | InlineFailure;

/** GET /guardrails/overview. */
export type GuardrailsOverviewResponse = GuardrailsOverviewDto | InlineFailure;

/** GET /guardrails/sessions/:sessionId/grants: a failure is `ok: false` with `code` and `errorText`, in the same shape. */
export type SessionGrantsResponse = SessionGrantsDto | InlineFailure;

/** GET /guardrails/sessions/:sessionId/rules: a failure is `ok: false` with `code` and `errorText`, in the same shape. */
export type SessionRulesResponse = SessionRulesDto | InlineFailure;

/** GET /sessions/:sessionId/background-tasks: `ApiFailure` is answered with `errorText` added when `inlineErrors=true` (backgroundRoute.ts). */
export type BackgroundTasksSourceResponse = Exclude<BackgroundTasksResponse, { ok: false }> | (Extract<BackgroundTasksResponse, { ok: false }> & { errorText: string }) | InlineFailure;

/** GET /models. */
export type ModelsSourceResponse = ModelsResponse | InlineFailure;

/** GET /owned. */
export type OwnedSourceResponse = OwnedListResponse | InlineFailure;

/** GET /summary when the registry was read: the counts of the alive sessions by status group. */
export interface SummaryOk extends SessionCountsDto {
  ok: true;
  /** Absent on success (declared so a view can read it on the union: the binding check does not narrow on `ok`). */
  errorText?: undefined;
  generatedAt: string;
  ownedError: ApiError | null;
  /** `ownedError` in one line; empty when none. */
  ownedErrorText: string;
  /** Number of registry files that could not be read. */
  unreadable: number;
  unreadableText: string;
}

/** GET /summary when the registry cannot be read (HTTP 200). */
export interface SummaryFailed {
  ok: false;
  generatedAt: string;
  error: ApiError;
  errorText: string;
}

/**
 * The binding check does not narrow on `$if: $sources.summary.ok`: a property read in a view must exist on every member of the union. The members that do not
 * send the counts say so with `?: undefined` (they really are absent from their JSON).
 */
type NoCounts = { [K in keyof SessionCountsDto]?: undefined };

export type SummaryResponse = SummaryOk | (SummaryFailed & NoCounts) | (InlineFailure & NoCounts);

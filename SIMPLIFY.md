# Simplification pass

Baseline `3bf65b3` (default branch) → branch `claude/nice-sagan-aqw29m`.

**Round 1 cut 1.08x, round 2 1.23x, round 3 1.28x cumulative** (non-test LOC
27,160 → 21,257). See "Round 2" and "Round 3" at the end.

## Before / after

Counted over `git ls-files` `.ts .tsx .mts .mjs .js`, excluding `src/vendor/`, with
`cat | wc -l` for LOC and `lizard` for complexity (decision points = sum of CCN − 1).

| Measure | Before | After |
|---|---|---|
| Code LOC (incl. tests) | 38,428 | 35,704 |
| Code LOC (non-test) | 27,160 | 24,558 |
| Files | 280 | 266 |
| Decision points | 4,447 | 4,285 |
| Functions over CC 10 | 90 | 84 |

## Abstractions questioned

- Mind LLM config, model registry, status pill, knowledge graph, persona traits: **deleted** (no model is called; the panel only showed them).
- Mind memory-confirm modal and shell-sync hook: **deleted** (not mounted).
- Six data-block hooks + `useOmniData`: **collapsed** into one `useFeedBlock`; mappers moved into their views.
- `ApiGateway` class + subscription list: **collapsed** to `fetchOmniData`. The list sent each block other blocks' data, whatever their params.
- `wire.service`: **deleted**; callers use `wireStore.addWire` (the admission point AGENTS.md names).
- `debug.ts` logger: **deleted** (off in production).
- `BlockRegistry` class: **collapsed** to a table plus a small object.
- Ten private `isRecord` copies: **collapsed** to one in `src/lib/utils.ts`.
- System/template shell sections and the `system:<x>` hotkey fallback: **deleted** (those shells no longer exist).
- Gateway normalizers, vault hydration, capability compiler, egress checks, 503 stubs: **kept**.
- Backup format (`account-saves-v1`): **kept**; it no longer carries `llmConfig`/`graph`.

## Hotspots touched (CCN before → after)

| Function | Before | After |
|---|---|---|
| `mindStore` merge | 13 | 9 |
| `ShellPanel` | 11 | 9 |
| `ApiGateway.fetch` → `fetchOmniData` | 11 | 9 |
| `MindPanel` | 10 | 8 |
| `handleKeyDown` (shell hotkeys) | 7 | 6 |

## Guardrails added

- `tsconfig.json`: `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noImplicitOverride`, `noUnusedLocals`, `noUnusedParameters`.
- `eslint.config.mjs` (runs under `npm run lint`): complexity 8, max-depth 3, max-lines-per-function 50,
  max-lines 300, max-params 3, no-nested-ternary, no-explicit-any, no-non-null-assertion,
  switch-exhaustiveness-check, strict-boolean-expressions and others, all typed.
- `eslint.ratchet.json` lists files that already break a rule. Remove a file from the list when you fix it, and never add one.
- `.claude/skills/cyclomatic-complexity/` vendored (SKILL.md + LICENSE).

## Verified

- `npx tsc --noEmit -p .`: 0 errors (with the new flags).
- `npx vitest run`: 90 files and 828 tests pass. The baseline had 840; the 12 removed tests covered deleted code.
- `npx eslint .`: 0 errors, 3 warnings (the baseline had 4).
- `npm run build`: passes.
- Not verified: `npm run scan:bundle` exits 2 because no secret env vars are set here, so it has nothing to look for. `test:e2e` and `build:next` were not run.

## Behavior changes

- Cmd/Ctrl+1-9 with no shell assigned to that slot no longer calls preventDefault.
- Backups no longer export Mind `llmConfig`/`graph`. Old backups that include them still import, and those fields are dropped.
- A data block no longer receives refreshes triggered by another block of the same API.

## Remaining work

- Top hotspots, untouched (security-critical validators; `grid.find` left with the router in round 2):
  - `validateManifest` 122
  - `CapabilityBlockView` 61
  - `collectInputs` 53
  - `validateValueType` 45
  - `fromJsonSchema` 44
  - `validateAuth` 42
  - `isSpeechObservationV1` 37
  - `parseSpeech` 35
  - `describeCommand` 33
- Ratchet (files per rule in `eslint.ratchet.json`):
  - strict-boolean-expressions 99
  - complexity 75
  - max-lines-per-function 56
  - explicit-module-boundary-types 52
  - no-non-null-assertion 49
  - no-unnecessary-condition 42
  - max-params 29
  - no-nested-ternary 28
  - max-lines 15
  - max-depth 7
- Not yet enabled:
  - `noUncheckedIndexedAccess` (746 errors)
  - `exactOptionalPropertyTypes` (68 errors)
- Owner decisions: round 2 made all of the round-1 list; round 3 removed the 20 unread
  `.env.example` variables.

## Round 2 (owner-approved cuts)

Same counting method, from round-1 head `edcef93`.

| Measure | Round-1 head | Round 2 | Original baseline |
|---|---|---|---|
| Code LOC (incl. tests) | 35,704 | 32,990 | 38,428 |
| Code LOC (non-test) | 24,558 | 22,035 (-10.3%) | 27,160 (cumulative -18.9%, 1.23x) |
| Files | 266 | 257 | 280 |
| Decision points | 4,285 | 3,824 | 4,447 |
| Functions over CC 10 | 84 | 71 | 90 |

Non-test excludes `*.test.*`, `*.spec.*`, `e2e/` and `test/`.

Cuts. Each archive tag points at the commit before its cut. The tags exist on the
branch's commits but could not be pushed from the agent session (the git proxy
returned 403); push them with
`git push origin 'refs/tags/archive/flyspace-*-2026-12-07'`.

- Wire router (`src/canvas/routing`, 1,799 lines with its test): replaced by plain elbow
  wires in `src/canvas/wirePath.ts` (71 lines). No lanes, hops or junction dots; wires
  may cross blocks. Tag `archive/flyspace-wire-router-2026-12-07`.
- Persona chat simulation (Think, Send, Regenerate, Run chain, the persona turn service
  and the cascade planner, -442 net): the persona block shows its wires, any saved
  conversation and the "AI answers are off" notice. Tag `archive/flyspace-persona-chat-2026-12-07`.
- Second speech recognizer: the Listen capability now captures through
  `interaction/browserSpeechAdapter`, the one push-to-talk uses by default, and stops 1.5 s
  after the last words. Speak keeps `speechSynthesis`. Tag
  `archive/flyspace-capability-recognizer-2026-12-07`.
- `interaction/engine.ts` is live (pointer and voice commands go through it), so it was
  trimmed, not deleted: 793 → 734 lines. Gone: `keep()` (Think replies into Mind pools),
  the test-only `speak()`/`hear()` entry points, a duplicate recent-interaction list.
  Tag `archive/flyspace-interaction-test-modules-2026-12-07`.
- Test-only modules: `utterances`, `memoryCanvas` and `scriptedSpeechAdapter` moved to
  `test/speech/`. `mutationInventory` and its source-text scan are deleted; its pointer
  behaviour tests stay as `pointerCommands.test.ts`. Nothing now checks by grep that UI
  code never writes canvas stores directly; AGENTS.md still states the rule. Same tag.
- Shell `currentPersona`/`currentAesthetic` and the palette's "Set Persona" items: removed.
  Backups stop writing them; older backups that carry them still restore (tested).
- `WireType` is `'push'` only; wires saved with other types still load and draw.
- MindPanel's own Context Highlighter (the top bar keeps the global one) and its
  always-disabled Think button: removed.
- Sweep: `executionRecord()` (no callers), the `spin` keyframes, five ratchet entries.

Ratchet now: strict-boolean-expressions 94, complexity 68, max-lines-per-function 52,
explicit-module-boundary-types 51, no-non-null-assertion 44, no-unnecessary-condition 38,
no-nested-ternary 26, max-params 22, max-lines 11, max-depth 4.

Removed URLs: none (no pages or API routes were cut).

Verified on Node 24: `npm run typecheck`, `npm run lint` (0 errors), `npm test`
(87 files, 780 tests), `npm run build`, and `npm run scan:bundle` after a build with
`--canaries` values in the environment, as CI does (PASS, 14 secrets, 34 files).
`test:e2e` was not run here; `e2e/golden-path.spec.ts` was updated for the persona change.

## Round 3 (structure, no feature removal)

Same counting method, from round-2 merge `606ed24`. Decision points and CC>10 here are a
plain `lizard <files>` over the same file list, run on `606ed24` and on this branch
(round 2 used a different lizard invocation, so compare only within this table).

| Measure | Round-2 merge | Round 3 | Original baseline |
|---|---|---|---|
| Code LOC (incl. tests) | 32,990 | 32,267 | 38,428 |
| Code LOC (non-test) | 22,035 | 21,257 (-3.5%) | 27,160 (cumulative -21.7%, 1.28x) |
| Files | 257 | 258 | 280 |
| Decision points (lizard default) | 4,985 | 4,950 | — |
| Functions over CC 10 (lizard default) | 114 | 111 | — |

Collapses:
- Data blocks (-333 net lines): each of the six data view files now
  exports the block itself, fetching through `useFeedBlock`, instead of a props-only view
  plus a one-caller `*BlockContent` wrapper in `ViewRegistry`. The header, refresh button,
  body state and "Updated" footer they each repeated are one `FeedFrame`; the OpenAlex and
  World Bank filters are a field table rendered by `FilterBar`. `ViewRegistry` is now just
  the id → component table. Enter in any World Bank filter now applies (it did only in the
  indicator box).
- Schemas and comments (-445 net lines): `omnidata.schema`'s `ApiCategory` and `api.schema`'s `GatewayCategory` were the same
  union; one remains. `ApiProvider.integration.gateway` is `ApiProvider.gateway` (every
  provider had one). Unused `OmniContent` fields dropped.
  Also gone: the "PROJECT OMNI: X" banner blocks (64 files) and per-field prose that
  restated field names.
- `.env.example`: the 20 unread variables listed in round 2 are gone, with the comments
  that described them. No other `.env*` file was touched.
- Test restored: `src/core/interaction/adapterBoundary.test.ts` walks the static import
  graph of each input and data adapter (browser speech, push-to-talk, speech input,
  speech observation, the Listen/Speak capability, the REST list adapter) and fails if
  any reaches `src/core/stores/`. A planted store import makes five of them fail; a
  sixth case checks the walker does see `session.ts`'s store imports.
- Ratchet: 7 entries removed (ViewRegistry clean on 5 rules, OpenAlexView and
  WorldBankView on one each).

Verified on Node 22.12 (`.nvmrc`): `npm run typecheck` (0 errors), `npm run lint`
(0 errors, 3 warnings), `npm test` (88 files, 787 tests: 780 + 7 new), `npm run build`,
and `npm run scan:bundle` after a canary build as CI does (PASS, 14 secrets, 34 files).
`build:next` and `test:e2e` were not run.

Why not 2x: about 5,400 of the remaining 21,257 lines are the capability compiler,
manifest validator, egress checks and key vault (security-critical and frozen by
AGENTS.md stop conditions), and most of the rest is live product UI. Reaching 13,580
lines would need user-visible removals. Candidates for the owner, with non-test sizes:
- Capability install door (OpenAPI compiler, `components/apis`, ApiSearch, registry
  search, API index): 2,268 lines.
- Spoken input (speech grammar, intent compiler, push-to-talk, VoiceControl, speech
  observation and feedback, Listen/Speak capability and block): 1,629 lines.
- Mind dock and panel, mindStore and mind schema: 1,510 lines.
- Shell system (ShellPanel, shellStore, templates, shell schema): 1,377 lines.
- Hacker News, CoinGecko and Polymarket bespoke views with their normalizers and
  `/api/polymarket` (the generic feed would need REST list entries instead): 1,042 lines.

# Simplification pass

Baseline `3bf65b3` (default branch) → branch `claude/nice-sagan-aqw29m`.

**Round 1 cut 1.08x; round 2 brings the cumulative cut to 1.23x** (non-test LOC
27,160 → 22,035). See "Round 2" at the end.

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
- Owner decisions: round 2 (below) made all of the round-1 list except `.env.example`.
- `.env.example` still lists variables nothing reads. It is left alone under the rule not
  to touch `.env*` files; the owner should delete these lines: `DECISION_PROVIDER`,
  `NEXT_PUBLIC_DECISION_PROVIDER`, `KEV_BASE_URL`, `KEV_MODEL`, `KEV_REVISION`,
  `OMNI_KEV_ENABLED`, `NEXT_PUBLIC_OMNI_KEV_ENABLED`, `OMNI_JEV_ENABLED`,
  `NEXT_PUBLIC_OMNI_JEV_ENABLED`, `OLLAMA_BASE_URL`, `OMNI_SPEECH_REALTIME_ENABLED`,
  `OMNI_REGISTRY_JEV_ENABLED`, `OMNI_HOUSE_KEYS`, `OMNI_GOOGLE_CLIENT_ID`,
  `OMNI_OAUTH_ORIGIN`, `OMNI_DEPLOYMENT_MODE`, `OMNI_AUTH_ISSUER`, `OMNI_AUTH_AUDIENCE`,
  `OMNI_TRUSTED_PROXY`, `NEXT_PUBLIC_OMNI_DEBUG`.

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

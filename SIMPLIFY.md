# Simplification pass

Baseline `3bf65b3` (default branch) → branch `claude/nice-sagan-aqw29m`.

**The cut is 1.08x, not the 2-4x asked for.** What is left is either product the live
site shows, or capability/egress validation that guards secrets. Cutting those is an owner
call; the candidates are listed under "Owner decisions".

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

- Top hotspots, untouched (security-critical validators):
  - `validateManifest` 122
  - `CapabilityBlockView` 61
  - `collectInputs` 53
  - `validateValueType` 45
  - `fromJsonSchema` 44
  - `validateAuth` 42
  - `grid.find` 41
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
- Owner decisions (the real path to 2x):
  - Orthogonal wire router (`src/canvas/routing`, ~1,700 lines with its test). It could become plain elbow paths.
  - Persona chat simulation (Think/Regenerate/Run chain, ~600 lines). It only ever appends refusals.
  - Two speech engines (`capabilities/speech.ts` and `interaction/browserSpeechAdapter`).
  - `interaction/engine.ts` (793 lines).
  - Test-only support modules shipped in `src/`:
    - `utterances`
    - `memoryCanvas`
    - `scriptedSpeechAdapter`
    - `mutationInventory`
  - The invisible shell `currentPersona`/`currentAesthetic` state. It is kept because the backup validator requires it.
  - Unused `WireType` variants.
  - `MindPanel`'s duplicate code highlighter.
- `.env.example` still lists stale variables (`NEXT_PUBLIC_OMNI_DEBUG`, Postgres). It was left alone under the rule not to touch `.env` files.

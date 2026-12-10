# Deployment

There is one deployment: the limited public preview at https://omni.syberlabs.io,
a Cloudflare Worker deployed by hand since 2026-10-03. `wrangler.jsonc` sets its
two demo flags and attaches the custom domain; it has no secret and no database.

Everything the preview could not reach was deleted on 2026-11-02 (`APEX_PLAN.md`
§7), including the code that spent provider keys. Do not set a provider key or a
database URL on the Worker: nothing reads them.

## What the preview serves

A local browser canvas with keyless public data. Canvas state stays in the
browser's IndexedDB unless the visitor saves an account backup (below).

| Route | Answer |
|-------|--------|
| `GET /`, static assets | the canvas |
| `GET /api/public`, `POST /api/public` | keyless proxy to a fixed list of public providers |
| `GET /api/polymarket` | Polymarket markets |
| `POST /api/llm`, `POST /api/jev-persona`, `POST /api/capability-broker`, `POST /api/registry-intent`, `GET /api/inference-runs` | always 503 |

The 503 routes are one-line stubs that no client calls. They stay because the
manual post-deploy checks below assert those answers on the live host after
every deploy, and a release that fails them is rolled back. Remove a stub only
together with its check in "After every deploy: check, then roll back on
failure".

## Deploying the preview

The `syberlabs.io` zone must be in the same Cloudflare account. Deploy from a
clean checkout of `main`:

```bash
npm ci
npm run build               # the same vinext build CI scans and tests
npx wrangler login          # once per machine, or set CLOUDFLARE_API_TOKEN
npm run start:vinext        # optional: smoke-test the Worker on localhost
npm run deploy:vinext
```

`npm run build` is the one build path: CI runs it in every job, scans its
`dist/client` for secret canaries, dry-runs the Worker bundle with wrangler,
and on every push to `main` uploads `dist/` plus that bundle as the
`omnios-release-<sha>` workflow artifact. The build is not byte-reproducible
(each run mints a new build id and chunk hashes), so a deploy that wants to
ship exactly what CI tested must download that artifact rather than rebuild;
a rebuild at the same commit runs the same command on the same source and
nothing more. `next build` remains only as the server the Playwright golden
path drives (`npm run build:next`); nothing deploys it.

### After every deploy: check, then roll back on failure

No workflow checks or rolls back a release any more. The person who runs
`npm run deploy:vinext` owns both steps, and does them straight after the
upload. They are the checks and the rollback that the removed
`deploy-preview.yml` ran, with the same routes, statuses and timing.

`workers.dev` and preview URLs are off, so the custom domain
`https://omni.syberlabs.io` is the only address. Each request carries the
header `Origin: https://omni.syberlabs.io`, the header
`content-type: application/json` and the body `{}`, and must answer with:

| Request | Expected status |
|---------|-----------------|
| `GET /` | 200 |
| `POST /api/llm` | 503 |
| `POST /api/jev-persona` | 503 |
| `POST /api/capability-broker` | 503 |
| `POST /api/registry-intent` | 503 |
| `GET /api/inference-runs` | 503 |

A new version can take a few seconds to reach every edge, so a failed round is
retried: up to six rounds, ten seconds apart, about a minute in all. The
release passes as soon as one round passes all six checks. This runs them:

```bash
PREVIEW_URL=https://omni.syberlabs.io
check() {  # method path expected-status
  code=$(curl -s -m 20 -o /dev/null -w '%{http_code}' -X "$1" \
    -H "Origin: $PREVIEW_URL" -H 'content-type: application/json' -d '{}' "$PREVIEW_URL$2")
  echo "$1 $2 -> $code (want $3)"
  [ "$code" = "$3" ]
}
verify() {
  check GET / 200 &&
  check POST /api/llm 503 &&
  check POST /api/jev-persona 503 &&
  check POST /api/capability-broker 503 &&
  check POST /api/registry-intent 503 &&
  check GET /api/inference-runs 503
}
result=FAILED
for attempt in 1 2 3 4 5 6; do
  if verify; then result=passed; break; fi
  echo "attempt $attempt failed; retrying"
  sleep 10
done
echo "post-deploy checks: $result"
```

If no round passes and the upload itself succeeded, roll back before doing
anything else: a wrong answer can mean the live host serves a paid route.
`npx wrangler rollback` restores the prior version:

```bash
npx wrangler rollback --name omni-os --message "Rollback, release <sha> failed its post-deploy checks" --yes
```

`<sha>` is the commit you deployed. If the upload failed, the prior version is
still live and there is nothing to roll back.

### Automatic deploys

The `deploy-preview.yml` workflow was removed on 2026-12-06 (it never ran: `DEPLOY_PREVIEW` was never set). The preview deploys by hand with the steps above.

## What CI already guarantees

Every push and PR, three jobs (`.github/workflows/ci.yml`):

| Job | Guarantees |
|-----|-----------|
| **Typecheck, Test & Build** | tsc, vitest, eslint (0 errors), the Worker build and dry run, Playwright golden path |
| **Client bundle carries no secrets** | Builds with a canary value for every name in `SECRET_ENV_VARS`, then fails if any reaches `dist/client` |
| **Dependency audit** | Production dependencies block on `high`; dev-only advisories are reported, not blocking |

The bundle scan does not grep for variable *names* - a name proves nothing, and
CI has no real keys. It builds with `ALPHA_VANTAGE_API_KEY=OMNI-CANARY-ALPHA_VANTAGE_API_KEY-<run id>`
and friends, then looks for those exact values in what a browser is served.

Run it locally against your own `.env`:

```bash
npm run build
npm run scan:bundle
```

It exits `2` rather than `0` if it could not have failed - no bundle, or no
secrets set. A scan that proves nothing does not get to report a pass.

## SyberLabs private account backups

The upper-right account control uses the host-only session at syberlabs.io via
credentialed requests to `/admin/api/v1/account` and `/admin/api/v1/saves`.
The versioned contract is `SyberLabs/MasterMind`
`docs/contracts/account-saves-v1.md`. Deploy that producer before this consumer.
Signing in returns through the sealed `/admin/return?app=omni` path; it does not
enable paid inference or change the public-preview restrictions.

All backup list, detail and create requests send `X-SyberLabs-Expected-User`
with the account shown when the operation began. The producer rejects a cookie
that changed to another account before accessing backup rows. A failed save
retains its original account, payload and retry UUID; a different displayed
account cannot take over that retry. Account changes invalidate old panel
responses before a restore can write browser storage.

Browser IndexedDB remains the live canvas. Save to account explicitly uploads a
private backup including notes and conversation content. Only current store keys
are included, legacy provider keys are stripped, and imported write/destructive
capability approvals are reset. Restore requires confirmation, downloads the
current canvas first, validates the backup, and uses the existing vault import
path. Local downloads remain available if central storage is unavailable.

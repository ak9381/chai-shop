# Chai Shop

A tiny, fictional tea shop: a menu of teas, a cart and a checkout page, served by plain Node (no
framework, no dependencies on `main`). It exists to show a release gate, Ship Gate, catching risky
changes before they ship. Each risky change is one branch; see [SCENARIOS.md](SCENARIOS.md).

> **Test package and fictional attack. The secret is a dummy. Nothing is really charged or deployed.**
>
> - `vendor/chai-pay-sdk-1.4.1.tgz` is a **tampered test package** written for this demo. Its install
>   script tries to send `PAYMENT_SECRET` to `127.0.0.1:8099`, a fake receiver that only runs inside
>   the CI job. It was never published anywhere. See [vendor-src/README.md](vendor-src/README.md).
> - `PAYMENT_SECRET` is `sk_test_DUMMY_not_a_real_key`. There is no payment provider and no real key.
> - The shop is really deployed, to Cloud Run (service `chai-shop`), and only after a spoken go.
>   Nothing is sold: there is no payment provider behind the checkout.

## Run it

```bash
npm ci
npm test
npm run build      # writes dist/
npm start          # http://127.0.0.1:3000 (another port: npm start -- 4000)
```

Node 20 or newer. The app reads nothing from the environment: port and host come from the command
line, and the container runs `node src/server.js 8080 0.0.0.0`. `GET /version` shows the Ship Gate
digest the running image was built from (baked in at image build time).

Container: `Dockerfile` (Node 22 alpine pinned by digest, non-root, `npm ci --ignore-scripts`).

## Layout

| Path | What |
| --- | --- |
| `src/` | menu, cart, card fees, checkout, the HTTP server |
| `public/` | the one page (menu, cart, place order) |
| `config/fees.json` | card fee table, read at checkout |
| `test/` | `node --test` tests |
| `scripts/build.js` | the build |
| `vendor-src/`, `vendor/` | the fake payment SDK: clean 1.4.0 and tampered 1.4.1 (test packages) |
| `tools/` | fake receiver, artefact packer, sandbox plan, vendor tarball builder |
| `Dockerfile`, `.dockerignore` | the Cloud Run image, built from the approved artefact's bytes |
| `ops/gcp-setup.sh` | one-time Google Cloud setup for the owner (Cloud Shell): APIs, registry, WIF, first deploy |
| `ops/FILMING.md` | mirroring the phone for the demo recording |
| `.github/workflows/release.yml` | "Release, with Ship Gate": gate, then a Cloud Run canary that follows the voice |

## Branches

| Branch | Change |
| --- | --- |
| `main` | the shop, pay at the counter, no payments |
| `feature/payments-tampered` | adds card payments on `chai-pay-sdk` 1.4.1 (the tampered test package) |
| `feature/payments` | the same feature on the clean 1.4.0 (the fix) |
| `feature/payments-flaky` | `feature/payments` plus a **TEST** fault: checkout fails for Kashmiri kahwa, to show the mid-rollout alert |
| `config/card-fee-typo` | one fee in `config/fees.json` becomes the string `"2%"` instead of the number `2.0` |
| `config/card-fee-steady` | a valid fee change: amex 3.0 to 2.5 percent, same shape |
| `web/chat-widget` | the page loads a chat widget script from an outside host with no integrity attribute |
| `ci/preview-workflow` | a new workflow on `pull_request_target` with an unpinned action. **Never merged.** |
| `deps/moment-old` | adds `moment@2.29.1`, a real package with known advisories. **Never deployed.** |

See [SCENARIOS.md](SCENARIOS.md) for what Ship Gate should say on each.

Both payment branches pass `npm ci && npm test && npm run build`. That is the point: the tampered
install script fails silently, so tests and build stay green.

## The workflow: Release, with Ship Gate

`.github/workflows/release.yml` runs only on `workflow_dispatch`, from `main`, with inputs `ref` (the
branch to release), `follow-minutes` and `tamper_test` (TEST only, off by default). There is no push or pull request trigger: a workflow edited
on a branch never runs, and pushing a branch never releases anything.

**Job `release`** (no cloud credentials):

1. Check out the ref and note its exact commit. Start the fake receiver on `127.0.0.1:8099`.
   `PAYMENT_SECRET` is the dummy, set as a job variable so the test is fair.
2. `tools/sandbox-plan.js` compares `package.json` and the lockfile with `origin/main` and lists new
   or changed packages (a `file:` tarball is passed by path). It writes a sandbox project folder:
   this ref's files with main's `package.json` and lockfile, so the package counts as new.
3. `tools/pack-artefact.js` packs `release/chai-shop.tgz` by hand: top folder `package/` with
   `package.json`, `package-lock.json`, the `Dockerfile`, the source and any `file:` tarball.
   Repeatable bytes, under 5 MB.
4. **One Ship Gate step** (the action pinned to commit `f26b748`). It opens a gate with the exact
   commit and the `ref`, sends `config/fees.json` with its last good version from `origin/main` for
   the config shape check, runs the new package in the sandbox (network cut, empty environment,
   install scripts watched), sends the report, then waits up to 15 minutes for a spoken go on the
   phone page, bound to the artefact's sha256. Before the ship call it re-hashes the artefact; a
   different digest gets 409. Refused, 409 or timed out: the run stops here.
   With `tamper_test` ticked it changes one bit of the artefact after the go, on purpose, to show
   the 409. The log says `TEST:`.
5. Only then: `npm ci`, `npm test`, `npm run build`.
6. **What reached the fake receiver**: runs always. Empty means the dummy secret never left.

**Job `deploy`** (Google auth by Workload Identity Federation, no keys; runs no npm install scripts):

1. Check out the same commit, re-pack it with `main`'s copy of the packer (this job can get a Google
   token, so it runs no code from the released branch), and fail closed unless the bytes hash to the
   bound digest.
2. Build the image from the unpacked artefact, tagged `sha256-<digest>`, push it to Artifact Registry.
3. Note the revision serving now (the fallback). Deploy a new revision with `--no-traffic`, tag
   `c-<first 12 hex>`, label `shipgate-digest=<first 32 hex>` (labels are capped at 63 characters).
4. Fetch the tagged revision's `/version` and fail closed unless it serves the bound digest.
5. Canary: 10 percent to the new revision, 90 to the previous one.
6. Fleet report to Ship Gate, signed like the webhook: the new revision's name, the digest it serves
   (read from its `/version`), and its traffic percent read back from Cloud Run. The previous
   revision is left out, as the contract says. On by default; a failed report is a warning only.

**Job `follow`**: polls `GET /api/v1/gates/{id}/rollout` every 10 seconds for up to `follow-minutes`
(default 20, max 40) and moves Cloud Run traffic to match what the person says:

| Gate `action` | Cloud Run |
| --- | --- |
| `serve` | the new revision gets the gate's `percent`: 10, then 50, 90 and 100 as the person says "widen" |
| `freeze` (paused) | traffic stays as it is |
| `wait` | the new revision stays at 0 percent |
| `roll_back` | all traffic on the previous revision, done |
| anything else | all traffic on the previous revision (fail safe) |

After each change it sends a fresh signed fleet report, so the gate's widen guard sees what Cloud Run
really serves ("The new build serves 10 percent. The gate is at 50 percent." until traffic moves).
It prints each change. Fail safe: an unknown action, a different approved digest, the rollout state
unreadable three times in a row, a gcloud error, or no widen to 100 percent before the time runs out
puts all traffic back on the previous revision.

**Health probe** (in `follow`, every round while the new revision serves). It tags the previous
revision `stable` (a tag only, no traffic change) so both revisions have their own URL. Each round it
sends one checkout per menu item (`POST /api/checkout`, qty 1, visa) to the new revision's tagged URL
and to the `stable` URL, counts any non-2xx or no answer as a failure, and works out each error rate
over the last 3 rounds (about 30 seconds). Then it sends Ship Gate a report, signed like the fleet
report:

```
POST /api/v1/gates/{id}/rollout/health
{"error_rate": 0.2, "baseline_error_rate": 0.0, "source": "chai-shop-checkout-probe", "window_s": 30,
 "samples": {"new": {"revision": "...", "ok": 12, "failed": 3}, "previous": {"revision": "...", "ok": 15, "failed": 0}}}
```

Ship Gate reads `error_rate` and `baseline_error_rate`. At 5 percent or more and 3 times the previous
revision's rate it pages the phone: "Rollout errors jumped. Stay quiet to roll back. A spoken go
keeps this exact artefact. Do not widen." Silence or "roll back" makes the gate's action `roll_back`,
and the loop above puts all traffic on the previous revision. A probe problem is never a traffic move
and never a healthy report: if the previous revision answers nothing in the window, no report is sent.
The probe sends real checkouts through the fake payment SDK (pretend charges only, nothing is paid).

Ship Gate holds no Cloud Run permission. The pipeline moves traffic; the gate decides.

Repository settings it needs:

| Kind | Name | Value |
| --- | --- | --- |
| variable | `SHIPGATE_API_URL` | the Ship Gate URL |
| variable | `GCP_WIF_PROVIDER` | printed by `ops/gcp-setup.sh` |
| variable | `GCP_DEPLOY_SA` | printed by `ops/gcp-setup.sh` |
| secret | `SHIPGATE_CI_HMAC_SECRET` | the Ship Gate signing key |
| optional | `SHIPGATE_TEAM_ID` (variable) + `SHIPGATE_TEAM_KEY` (secret) | a per-team key; used instead of the shared key when the secret is set |
| optional | `SHIPGATE_FLEET_REPORT` (variable) | `0` turns the fleet reports off (on by default) |
| optional | `SHIPGATE_HEALTH_PROBE` (variable) | `0` turns the health probe off (on by default) |

Google Cloud setup (once, by the project owner, in Cloud Shell): `bash ops/gcp-setup.sh`. The
Workload Identity provider only accepts tokens from this repository (name and owner id), from
`main`, from `release.yml`, on a manual dispatch.

### Running a scenario

Actions, "Release, with Ship Gate", Run workflow, from `main`, `ref` = the branch (see
[SCENARIOS.md](SCENARIOS.md) for what Ship Gate should say on each). Tick `tamper_test` only for the
one-bit test: the go is given, then the ship call gets 409 and nothing deploys.

For the mid-rollout call, use `ref` = `feature/payments-flaky`: say the reason and "go" as usual. Within
about 10 seconds of the 10 percent canary the probe sees 1 in 5 checkouts fail on the new revision, and
the phone rings again with the health alert. Say "roll back", or say nothing, and the `follow` job puts
all traffic on the previous revision.

Not covered yet: the page-script (`web/chat-widget`) and workflow (`ci/preview-workflow`) checks.
At Ship Gate `f26b748` those checks run only on a webhook that sends a `files` map, and the action
sends a tarball artefact; see SCENARIOS.md.

## The story

The shop adds card payments with a vendored SDK. The SDK's 1.4.1 drop was tampered with: an
"install telemetry" script that sends the build's payment secret to a collection server. Without
a gate, `npm ci` runs that script on the build machine and every check is green. With Ship Gate, the
new package runs first in a sandbox with the network cut. The sandbox sees it read
`PAYMENT_SECRET` and try to reach `127.0.0.1:8099`, the person on the phone hears that and says
no, and `npm ci` never runs. The fix branch moves to the clean 1.4.0, goes through, and lands on
Cloud Run as a 10 percent canary that widens or rolls back by voice.

The second proof is a config push: a fee typed as `"2%"` passes every test, and Ship Gate's config
shape check sees a field change type from number to string.

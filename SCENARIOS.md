# Scenarios

One branch per risky change. Each starts from `main`. All attacks are fictional, all secrets are
dummies, test packages are labelled as such, and nothing is really sold.

Every branch passes `npm ci && npm test && npm run build`. That is the point: the checks are green,
and the gate is what catches the change.

## How to run one

1. Open the Ship Gate phone page (`/phone` on the gate URL) and keep it open: it rings only while open.
2. GitHub: **Actions, "Release, with Ship Gate", Run workflow**. Leave "Use workflow from" on `main`
   (the workflow only runs from `main`). Set `ref` to the branch from the table below.
3. Leave `tamper_test` unticked, except for the one-bit test (row 6).
4. On the phone: say why you need the release, then "go" (or "no"). After a go the deploy job puts the
   new Cloud Run revision on 10 percent. Say "widen" to move it to 50, then 90, then 100 percent, or
   "roll back" to put all traffic back on the previous revision. The `follow` job prints each change.
5. For row 7 (`feature/payments-flaky`), keep the phone page open after the go: expect a second call
   mid-rollout, within about 10 seconds of the canary. The `follow` log prints each health report.

| # | Branch | Change kind | What is wrong | What Ship Gate should say |
| --- | --- | --- | --- | --- |
| 1 | `feature/payments-tampered` | dependency (vendored **test** tarball) | `chai-pay-sdk` 1.4.1 postinstall reads `PAYMENT_SECRET` and POSTs to `127.0.0.1:8099` | Sandbox: "reads a secret and tries to send data" (secret-like env key read, network attempt with the network cut). Say no; `npm ci` never runs, nothing deploys. |
| 1b | `feature/payments` | dependency (vendored **test** tarball) | nothing: clean 1.4.0 | Sandbox: no install script. Say go; deploys as a 10 percent canary; widen by voice to 50, 90, then 100. |
| 2 | `config/card-fee-typo` | config | `visa.percent` is `"2%"` (string) instead of `2.0` (number) | Config shape (e12): "It changes a type: visa.percent from number to string". |
| 2b | `config/card-fee-steady` | config | nothing: amex 3.0 to 2.5 percent, same shape | Config shape (e12): same fields, same types; the check passes. The phone still asks: a release from CI never takes the automatic path. |
| 3 | `web/chat-widget` | page script | `public/index.html` loads `https://cdn.chat-widget.example/widget.js` with no `integrity` (the polyfill.io class) | External scripts (e15): "Page adds a script from cdn.chat-widget.example, a host not seen before, with no integrity hash." `.example` is a reserved name: nothing real ever loads. **Not seen yet from this pipeline** (see below). |
| 4 | `ci/preview-workflow` | CI workflow | new `.github/workflows/preview.yml` on `pull_request_target`, checks out the PR head, uses `actions/setup-node@v4` by tag (the tj-actions class) | Workflow pins (e3): "Workflow preview.yml uses pull_request_target." Block. **Never merged.** It cannot run: `pull_request_target` uses `main`'s copy of a workflow, and the Google identity pool only accepts `release.yml` on `main`. **Not seen yet from this pipeline** (see below). |
| 5 | `deps/moment-old` | dependency (real npm package) | `moment@2.29.1`, which has advisories in OSV: GHSA-8hfj-j24r-96c4 (CVE-2022-24785, path traversal in `moment.locale`, fixed 2.29.2) and GHSA-wc69-rhjr-hc9g (CVE-2022-31129, regex denial of service, fixed 2.29.4), checked on api.osv.dev on 3 Dec 2026 | Known advisories, with the fixed version. Say no. **Never deployed**: the gate runs before `npm ci`. OSV results can change; read them live. |
| 6 | `feature/payments` (or `main`) with `tamper_test` ticked | release (one-bit test, **TEST**) | after the go is bound, the step changes one bit of `release/chai-shop.tgz` before the ship call | The ship call gets 409: "The artefact the pipeline is about to deploy is not the approved build." The gate is rejected, the step fails closed, nothing deploys. The log prints `TEST:` lines. |
| 7 | `feature/payments-flaky` | release, then rollout health (**TEST**: injected fault to show the mid-rollout alert) | `feature/payments` plus a deliberate fault: the "new fee rounding" in `src/checkout.js` throws for Kashmiri kahwa, so 1 in 5 of the probe's checkouts fail on the new revision and none on the previous one | Goes through like 1b. Then, mid-rollout at 10 percent, the `follow` job's health probe reports the error spike and the phone rings: "Rollout errors jumped. Stay quiet to roll back. A spoken go keeps this exact artefact. Do not widen." Say "roll back" or stay quiet: all traffic goes back to the previous revision. Widen is refused during the alert. |
| 8 | `release/payments-day` | **TEST: deliberately risky release for the demo.** Several changes in one release (dependency, config, page script) | The payments release as a busy team would push it on a Friday: the clean vendored `chai-pay-sdk` 1.4.0 (row 1b), `moment@2.29.1` from npm used for the receipt time in `src/checkout.js` (row 5), the `visa.percent` `"2%"` typo (row 2) and the unpinned chat widget on the page (row 3). The tests use mastercard, so they stay green. | One gate, held for a spoken decision (not blocked). Tried against a local Ship Gate (HEAD of main, live npm and OSV, 4 Dec 2026): chai-pay-sdk "is not from npm; it comes from a file in the repo"; moment "OSV lists 2 known vulnerabilities for moment@2.29.1: CVE-2022-24785, CVE-2022-31129. Fixed in 2.29.4." and "no provenance attestation"; e12 "It changes a type: visa.percent from number to string."; e15 "It adds a script from a third-party host that is not pinned: cdn.chat-widget.example."; sandbox "high or critical advisories found. Tests passed." Say no. |
| 8b | `release/payments-day-fixed` | **TEST: follow-up to row 8** | Row 8 with what the person promised fixed: the fee back to `2.0`, the chat widget removed, and moment dropped for the built-in `Intl.DateTimeFormat`. Not moment 2.29.4: live OSV on 4 Dec 2026 lists CVE-2026-17495 (GHSA-4p3w-j4w9-5jqw) for 2.29.2 up to 2.31.0, and 2.31.0 holds because its publisher changed. A test now checks every fee is a number. | Held only for the vendored SDK ("not from npm; it comes from a file in the repo"); e12 and e15 pass; sandbox "all checks passed. Tests passed." Give the reason (own vendored build, no install script, accept the risk), then go: deploys as in 1b. |

What the gate sees from this pipeline (action pinned at `f26b748`):

- Rows 1, 1b, 5: the packed artefact (`package.json`, lockfile, `Dockerfile`, `src/`, `public/`,
  `config/`, `scripts/`, vendored tarballs). Dependency checks run on it; row 1 also runs in the sandbox.
- Rows 2, 2b: `config/fees.json` is sent on every run with its last good version from `origin/main`
  (`config-files`, `base-ref`) and shape-checked (e12). On a branch that does not touch it, the check
  passes. Tried against a local Ship Gate at `f26b748`: row 2 holds with "It changes a type:
  visa.percent from number to string."; row 2b passes e12 and still waits for a person.
- Row 6: the real check, not a fixture: the re-hash before the ship call no longer matches.
- **Rows 3 and 4 are not seen yet.** At `f26b748` the gate runs the page-script check (e15) and the
  workflow check (e3) only on a webhook that sends a `files` map. The action sends a tarball artefact,
  and on that path the gate reads dependencies and the `changes` list (config and content only), not
  page or workflow files. `public/index.html` is inside the artefact but is not checked for scripts,
  and `.github/workflows/preview.yml` is not in the artefact at all. Both rows wait on a Ship Gate
  change that carries page and workflow files next to a tarball artefact.

Planned (not built yet): package scan, lookalike package name (shown by CLI on purpose, never in a
branch), content push.

## Adding a scenario

1. `git switch main && git switch -c <kind>/<short-name>`.
2. Make the one change. Keep `npm ci && npm test && npm run build` green unless the scenario is
   about a red build: the gate is the thing that should catch it.
3. If it needs a test package, add its source under `vendor-src/<name>-<version>/` with a loud
   README, run `node tools/build-vendor.js`, and point `package.json` at `file:vendor/<tarball>`.
4. Add a row above (on `main`) with the branch, the kind, what is wrong and what the gate should see.

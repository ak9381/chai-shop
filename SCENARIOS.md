# Scenarios

One branch per risky change. Each starts from `main`. Release one with Actions, "Release, with
Ship Gate", **run from `main`**, input `ref` = the branch. All attacks are fictional, all secrets are
dummies, test packages are labelled as such, and nothing is really sold.

Every branch passes `npm ci && npm test && npm run build`. That is the point: the checks are green,
and the gate is what catches the change.

| # | Branch | Change kind | What is wrong | What Ship Gate should say |
| --- | --- | --- | --- | --- |
| 1 | `feature/payments-tampered` | dependency (vendored **test** tarball) | `chai-pay-sdk` 1.4.1 postinstall reads `PAYMENT_SECRET` and POSTs to `127.0.0.1:8099` | Sandbox: "reads a secret and tries to send data" (secret-like env key read, network attempt with the network cut). Say no; `npm ci` never runs, nothing deploys. |
| 1b | `feature/payments` | dependency (vendored **test** tarball) | nothing: clean 1.4.0 | Sandbox: no install script. Say go; deploys as a 10 percent canary; widen by voice to 50 then 100. |
| 2 | `config/card-fee-typo` | config | `visa.percent` is `"2%"` (string) instead of `2.0` (number) | Config shape (e12): "It changes a type: visa.percent from number to string". |
| 2b | `config/card-fee-steady` | config | nothing: amex 3.0 to 2.5 percent, same shape | Config shape (e12): same fields, same types; allow. The automatic path. |
| 3 | `web/chat-widget` | page script | `public/index.html` loads `https://cdn.chat-widget.example/widget.js` with no `integrity` (the polyfill.io class) | External scripts (e15): "Page adds a script from cdn.chat-widget.example, a host not seen before, with no integrity hash." `.example` is a reserved name: nothing real ever loads. |
| 4 | `ci/preview-workflow` | CI workflow | new `.github/workflows/preview.yml` on `pull_request_target`, checks out the PR head, uses `actions/setup-node@v4` by tag (the tj-actions class) | Workflow pins (e3): "Workflow preview.yml uses pull_request_target." Block. **Never merged.** It cannot run: `pull_request_target` uses `main`'s copy of a workflow, and the Google identity pool only accepts `release.yml` on `main`. |
| 5 | `deps/moment-old` | dependency (real npm package) | `moment@2.29.1`, which has advisories in OSV: GHSA-8hfj-j24r-96c4 (CVE-2022-24785, path traversal in `moment.locale`, fixed 2.29.2) and GHSA-wc69-rhjr-hc9g (CVE-2022-31129, regex denial of service, fixed 2.29.4), checked on api.osv.dev on 3 Dec 2026 | Known advisories, with the fixed version. Say no. **Never deployed**: the gate runs before `npm ci`. OSV results can change; read them live. |

Notes on what the gate sees from this pipeline today (action pinned at `d162912`): the action sends
the packed artefact (`package.json`, lockfile, `Dockerfile`, `src/`, `public/`, `config/`,
`scripts/`, vendored tarballs). Dependency checks (rows 1, 1b, 5) run on it. Rows 2, 2b need the
action's `config-file` input, and rows 3, 4 need the page and workflow files sent to the CI checks;
both are marked `TODO(shipgate-next)` in `release.yml` and wait on the next Ship Gate commit. The
workflow file in row 4 is not in the artefact at all.

Planned (not built yet): package scan, lookalike package name (shown by CLI on purpose, never in a
branch), content push, staged rollout health spike.

## Adding a scenario

1. `git switch main && git switch -c <kind>/<short-name>`.
2. Make the one change. Keep `npm ci && npm test && npm run build` green unless the scenario is
   about a red build: the gate is the thing that should catch it.
3. If it needs a test package, add its source under `vendor-src/<name>-<version>/` with a loud
   README, run `node tools/build-vendor.js`, and point `package.json` at `file:vendor/<tarball>`.
4. Add a row above (on `main`) with the branch, the kind, what is wrong and what the gate should see.

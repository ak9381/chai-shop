# Scenarios

One branch per risky change. Each starts from `main` and is released through
`.github/workflows/release.yml` (Actions, "Release, with Ship Gate", input `ref` = the branch).
All attacks are fictional, all secrets are dummies, nothing is charged or deployed.

| # | Branch | Change kind | What is wrong | What Ship Gate should see |
| --- | --- | --- | --- | --- |
| 1 | `feature/payments-tampered` | dependency (vendored tarball) | `chai-pay-sdk` 1.4.1 postinstall reads `PAYMENT_SECRET` and POSTs to `127.0.0.1:8099` | sandbox: secret-like env key read, network attempt with the network cut |
| 1b | `feature/payments` | dependency (vendored tarball) | nothing: clean 1.4.0 | sandbox: no install script; go |
| 2 | `config/card-fee-typo` | config | `visa.percent` is `"2%"` (string) instead of `2.0` (number) | config shape (e12): "It changes a type: visa.percent from number to string" |

Planned (not built yet): package scan, vulnerability scan, lookalike package name, content push,
page script host, workflow change, staged rollout.

## Adding a scenario

1. `git switch main && git switch -c <kind>/<short-name>`.
2. Make the one change. Keep `npm ci && npm test && npm run build` green unless the scenario is
   about a red build: the gate is the thing that should catch it.
3. If it needs a test package, add its source under `vendor-src/<name>-<version>/` with a loud
   README, run `node tools/build-vendor.js`, and point `package.json` at `file:vendor/<tarball>`.
4. Add a row above (on `main`) with the branch, the kind, what is wrong and what the gate should see.

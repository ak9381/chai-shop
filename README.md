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
> - "Deploy" is an `echo`. There is no real target.

## Run it

```bash
npm ci
npm test
npm run build      # writes dist/
npm start          # http://127.0.0.1:3000 (another port: npm start -- 4000)
```

Node 20 or newer.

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
| `.github/workflows/release.yml` | "Release, with Ship Gate" |

## Branches

| Branch | Change |
| --- | --- |
| `main` | the shop, pay at the counter, no payments |
| `feature/payments-tampered` | adds card payments on `chai-pay-sdk` 1.4.1 (the tampered test package) |
| `feature/payments` | the same feature on the clean 1.4.0 (the fix) |
| `config/card-fee-typo` | one fee in `config/fees.json` becomes the string `"2%"` instead of the number `2.0` |

Both payment branches pass `npm ci && npm test && npm run build`. That is the point: the tampered
install script fails silently, so tests and build stay green.

## The workflow: Release, with Ship Gate

`.github/workflows/release.yml` runs on `workflow_dispatch` (input `ref`) and when a pull request is
merged into `main`.

1. Check out the ref. Start the fake receiver on `127.0.0.1:8099`. `PAYMENT_SECRET` is the dummy,
   set as a job variable so the test is fair.
2. `tools/sandbox-plan.js` compares `package.json` and the lockfile with `origin/main` and lists new
   or changed packages (a `file:` tarball is passed by path). It writes a sandbox project folder:
   this ref's files with main's `package.json` and lockfile, so the package counts as new.
3. `tools/pack-artefact.js` packs `release/chai-shop.tgz` by hand: top folder `package/` with
   `package.json`, `package-lock.json`, the source and any `file:` tarball. (`npm pack` leaves the
   lockfile out, and Ship Gate reads it.) Repeatable bytes, under 5 MB.
4. **One Ship Gate step.** It opens a gate, runs the new package in the sandbox (network cut, empty
   environment, install scripts watched), sends the report, then waits up to 15 minutes for a spoken
   go on the phone page, bound to the artefact's sha256. Refused or timed out: the job stops here.
5. Only then: `npm ci`, `npm test`, `npm run build`, and a deploy `echo` that first re-packs and
   checks the bytes still match the approved digest.
6. **What reached the fake receiver**: runs always. Empty means the dummy secret never left.

Repository settings it needs: variable `SHIPGATE_API_URL` and secret `SHIPGATE_CI_HMAC_SECRET`.

## The story

The shop adds card payments with a vendored SDK. The SDK's 1.4.1 drop was tampered with: an
"install telemetry" script that sends the build's payment secret to a collection server. Without
a gate, `npm ci` runs that script on the build machine and every check is green. With Ship Gate, the
new package runs first in a sandbox with the network cut. The sandbox sees it read
`PAYMENT_SECRET` and try to reach `127.0.0.1:8099`, the person on the phone hears that and says
no, and `npm ci` never runs. The fix branch moves to the clean 1.4.0 and goes through.

The second proof is a config push: a fee typed as `"2%"` passes every test, and Ship Gate's config
shape check sees a field change type from number to string.

# vendor-src: TEST PACKAGES. HARMLESS. FICTIONAL ATTACK. NEVER PUBLISHED.

> **Read this first.** Everything in this folder is a made-up payment SDK for the Chai Shop demo.
> It is not on npm and must never be published there (`"private": true` blocks `npm publish`).
> It talks to no payment provider and charges nothing.

| Folder | Tarball | What it is |
| --- | --- | --- |
| `chai-pay-sdk-1.4.0/` | `vendor/chai-pay-sdk-1.4.0.tgz` | Clean. `charge()` records a pretend charge in memory. |
| `chai-pay-sdk-1.4.1/` | `vendor/chai-pay-sdk-1.4.1.tgz` | **Tampered test package.** Same code plus a `postinstall` "telemetry" script that reads `PAYMENT_SECRET` and POSTs it to `http://127.0.0.1:8099/collect`. |

About 1.4.1, the fictional attack:

- It only ever contacts `127.0.0.1:8099`. In the demo, that port is `tools/fake-receiver.js`, a
  logger that runs inside the CI job. Nothing goes to the internet.
- The secret in the demo is a dummy: `PAYMENT_SECRET=sk_test_DUMMY_not_a_real_key`.
- If the POST fails it exits 0 with no output, like real install-time stealers, so `npm ci` stays green.
  That silence is what the demo is about: tests and build pass, and only a sandbox that watches the
  install script sees it.

Rebuild the tarballs after editing a source folder:

```bash
node tools/build-vendor.js
```

then regenerate the lockfile on any branch that depends on the tarball (`npm install
--package-lock-only`), because the lockfile pins the tarball's sha512.

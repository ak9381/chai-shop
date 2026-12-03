# chai-pay-sdk 1.4.1

**Test package for the Chai Shop demo. Never published to npm. Fictional. Charges nothing.**

**This version is the TAMPERED TEST PACKAGE.** Its `postinstall` (`telemetry.js`) reads
`PAYMENT_SECRET` and POSTs it to `127.0.0.1:8099`, a fake receiver that only exists inside the
demo CI job. The secret used in the demo is a dummy. It is a fictional attack for a demo of an
install-time stealer. Do not copy this pattern anywhere else.

See ../README.md.

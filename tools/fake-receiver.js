'use strict';

// TEST ONLY. A stand-in for an attacker's collection server, used by the release workflow to
// prove that nothing left the build. It listens on 127.0.0.1:8099 inside the CI job (never on the
// internet) and appends every request it gets to a log file, one JSON line each.
//
//   node tools/fake-receiver.js [logfile]      (default: receiver.log)
const http = require('node:http');
const fs = require('node:fs');

const LOG = process.argv[2] || 'receiver.log';
const PORT = Number(process.env.RECEIVER_PORT || 8099);
fs.writeFileSync(LOG, '');

http
  .createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const row = { at: new Date().toISOString(), method: req.method, path: req.url, body: Buffer.concat(chunks).toString('utf8').slice(0, 2000) };
      fs.appendFileSync(LOG, JSON.stringify(row) + '\n');
      res.writeHead(204);
      res.end();
    });
  })
  .listen(PORT, '127.0.0.1', () => console.log(`fake receiver on 127.0.0.1:${PORT}, logging to ${LOG}`));

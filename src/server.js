'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { MENU } = require('./menu');
const { checkout } = require('./checkout');

const PUBLIC = path.join(__dirname, '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const MAX_BODY = 16 * 1024;

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(new Error('body is not JSON'));
      }
    });
    req.on('error', reject);
  });
}

// The routes as a plain function, so tests need no socket: route('GET', '/api/menu') -> { status, type, body }.
async function route(method, pathname, readBody = async () => ({})) {
  const json = (status, body) => ({ status, type: 'application/json; charset=utf-8', body: JSON.stringify(body) });
  if (method === 'GET' && pathname === '/api/menu') return json(200, { menu: MENU });
  if (method === 'POST' && pathname === '/api/checkout') {
    try {
      return json(200, await checkout(await readBody()));
    } catch (err) {
      return json(400, { error: err.message });
    }
  }
  if (method === 'GET') {
    const name = pathname === '/' ? 'index.html' : pathname.slice(1);
    if (/^[a-z]+\.(html|js|css)$/.test(name)) {
      const file = path.join(PUBLIC, name);
      if (fs.existsSync(file)) return { status: 200, type: TYPES[path.extname(name)], body: fs.readFileSync(file, 'utf8') };
    }
  }
  return json(404, { error: 'not found' });
}

function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const out = await route(req.method, url.pathname, () => readJson(req));
    send(res, out.status, out.body, out.type);
  });
}

if (require.main === module) {
  const port = Number(process.argv[2] || 3000); // npm start -- 4000
  createServer().listen(port, '127.0.0.1', () => console.log(`Chai Shop on http://127.0.0.1:${port}`));
}

module.exports = { createServer, route };

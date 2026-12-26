// Shared in-memory server for UI review. Never loaded by the production app.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import mock from './mock.cjs';
const { MockServer } = mock;
const db = new MockServer();
const host = process.argv[2] || '127.0.0.1';
const port = Number(process.argv[3] || 4175);
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    res.setHeader('Cache-Control', 'no-store');
    if (url.pathname.startsWith('/api/v1/')) {
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 100000) {
          res.writeHead(413).end();
          return;
        }
      }
      const r = db.handle({
        path: req.url,
        method: req.method,
        headers: req.headers,
        body: raw ? JSON.parse(raw) : undefined,
      });
      res.writeHead(r.status, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify(r.body));
    }
    const asset = /^\/assets\/[a-zA-Z0-9_.-]+\.(css|js)$/.exec(url.pathname);
    const file = asset ? 'dist' + asset[0] : 'dist/index.html';
    const data = readFileSync(new URL(file, import.meta.url));
    res.writeHead(200, {
      'Content-Type':
        (asset ? (asset[1] === 'css' ? 'text/css' : 'text/javascript') : 'text/html') + '; charset=utf-8',
    });
    res.end(data);
  } catch {
    res.writeHead(400).end();
  }
}).listen(port, host, () => console.log('MOCK ONLY | http://' + host + ':' + port + ' | Ctrl+C to stop'));

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createApp } from '../src/app.js';

function invokeApp(app, { method = 'GET', url = '/', headers = {} }) {
  return new Promise((resolve) => {
    const req = new EventEmitter();
    req.method = method;
    req.url = url;
    req.originalUrl = url;
    req.headers = headers;
    req.socket = { remoteAddress: '127.0.0.1' };
    req.connection = req.socket;

    const resHeaders = {};
    const chunks = [];
    const res = new EventEmitter();
    res.statusCode = 200;
    res.locals = {};
    res.setHeader = (k, v) => {
      resHeaders[k.toLowerCase()] = v;
    };
    res.getHeader = (k) => resHeaders[k.toLowerCase()];
    res.removeHeader = (k) => {
      delete resHeaders[k.toLowerCase()];
    };
    res.writeHead = (code, hdrs = {}) => {
      res.statusCode = code;
      Object.entries(hdrs).forEach(([k, v]) => res.setHeader(k, v));
    };
    res.write = (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      return true;
    };
    res.end = (chunk) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      const raw = Buffer.concat(chunks).toString('utf8');
      let data = raw;
      try {
        data = JSON.parse(raw);
      } catch {
        // non-JSON response
      }
      resolve({ status: res.statusCode, headers: resHeaders, data });
    };

    app.handle(req, res);
  });
}

test('GET /api/health returns 200 and AI configuration status', async () => {
  const app = createApp();
  const res = await invokeApp(app, { method: 'GET', url: '/api/health' });
  assert.equal(res.status, 200);
  assert.equal(res.data.status, 'ok');
  assert.ok(res.data.aiStatus);
  assert.equal(typeof res.data.aiStatus.configured, 'boolean');
});

test('Protected routes reject unauthenticated requests with 401', async () => {
  const app = createApp();
  const resMatches = await invokeApp(app, { method: 'GET', url: '/api/matches' });
  assert.equal(resMatches.status, 401);

  const resAdmin = await invokeApp(app, { method: 'GET', url: '/api/admin/stats' });
  assert.equal(resAdmin.status, 401);
});

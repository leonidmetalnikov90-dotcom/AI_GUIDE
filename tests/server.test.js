import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../server.js';

// Тестовая папка: root/public — то, что сервер раздаёт,
// root/server.js — «секрет» снаружи, до которого нельзя дотянуться через `..`.
let root;
let server;
let port;

before(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-'));
  const pub = path.join(root, 'public');
  fs.mkdirSync(pub);
  fs.writeFileSync(path.join(pub, 'index.html'), '<!doctype html><title>t</title>');
  fs.writeFileSync(path.join(pub, 'styles.css'), 'body{}');
  fs.writeFileSync(path.join(pub, 'app.js'), 'export {};');
  fs.writeFileSync(path.join(root, 'server.js'), 'SECRET');

  server = createServer(pub);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(root, { recursive: true, force: true });
});

// http.request, а не fetch: fetch сам схлопывает `..` в адресе,
// и тогда проверка обхода папки ничего бы не проверяла.
function request(method, rawPath) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: rawPath }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('/ отдаёт index.html как HTML', async () => {
  const res = await request('GET', '/');
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /^text\/html/);
  assert.match(res.body, /<title>t<\/title>/);
});

test('/health отвечает ok', async () => {
  const res = await request('GET', '/health');
  assert.equal(res.status, 200);
  assert.equal(res.body, 'ok');
});

test('несуществующий файл — 404', async () => {
  const res = await request('GET', '/nope');
  assert.equal(res.status, 404);
});

test('/../server.js не выходит за пределы public — 404', async () => {
  const res = await request('GET', '/../server.js');
  assert.equal(res.status, 404);
  assert.doesNotMatch(res.body, /SECRET/);
});

test('/%2e%2e/server.js не выходит за пределы public — 404', async () => {
  const res = await request('GET', '/%2e%2e/server.js');
  assert.equal(res.status, 404);
  assert.doesNotMatch(res.body, /SECRET/);
});

test('битый %-код — 400', async () => {
  const res = await request('GET', '/%E0%A4%A');
  assert.equal(res.status, 400);
});

test('POST — 405', async () => {
  const res = await request('POST', '/');
  assert.equal(res.status, 405);
});

test('HEAD отвечает без тела', async () => {
  const res = await request('HEAD', '/');
  assert.equal(res.status, 200);
  assert.equal(res.body, '');
});

test('CSS и JS отдаются с правильным типом', async () => {
  const css = await request('GET', '/styles.css');
  assert.match(css.headers['content-type'], /^text\/css/);
  const js = await request('GET', '/app.js?v=1');
  assert.equal(js.status, 200);
  assert.match(js.headers['content-type'], /^text\/javascript/);
});

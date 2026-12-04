// Крошечный сервер: раздаёт файлы из папки public и отвечает на /health.
// Только встроенные модули Node.js, без зависимостей.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function send(req, res, status, body, type = 'text/plain; charset=utf-8') {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
  res.writeHead(status, {
    'Content-Type': type,
    'Content-Length': buf.length,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-cache',
  });
  res.end(req.method === 'HEAD' ? undefined : buf);
}

export function createServer(publicDir) {
  const root = path.resolve(publicDir);

  return http.createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      return send(req, res, 405, 'method not allowed');
    }

    const rawPath = (req.url || '/').split('?')[0];
    let urlPath;
    try {
      urlPath = decodeURIComponent(rawPath);
    } catch {
      return send(req, res, 400, 'bad request');
    }
    if (urlPath.includes('\0')) return send(req, res, 400, 'bad request');

    if (urlPath === '/health') return send(req, res, 200, 'ok');
    if (urlPath === '/') urlPath = '/index.html';

    // Путь, который после разбора уходит за пределы public, считаем несуществующим.
    const filePath = path.resolve(root, '.' + urlPath);
    if (!filePath.startsWith(root + path.sep)) return send(req, res, 404, 'not found');

    const type = MIME[path.extname(filePath).toLowerCase()];
    if (!type) return send(req, res, 404, 'not found');

    try {
      const data = await fs.readFile(filePath);
      return send(req, res, 200, data, type);
    } catch {
      return send(req, res, 404, 'not found');
    }
  });
}

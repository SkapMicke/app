const fs = require('node:fs/promises');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
};

module.exports = async (req, res) => {
  try {
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.statusCode = 405;
      res.end();
      return;
    }

    const url = new URL(req.url, 'https://sounders.local');
    let reqPath = decodeURIComponent(url.pathname);
    if (reqPath === '/') reqPath = '/index.html';

    const target = path.resolve(root, '.' + reqPath);
    if (!target.startsWith(root + path.sep) || !mime[path.extname(target)]) {
      res.statusCode = 404;
      res.end('Not found');
      return;
    }

    const content = await fs.readFile(target);
    res.setHeader('Content-Type', mime[path.extname(target)]);
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.statusCode = 200;
    res.end(req.method === 'HEAD' ? undefined : content);
  } catch {
    res.statusCode = 404;
    res.end('Not found');
  }
};

/**
 * 饷店前端开发服务器（零依赖）
 * 1. 托管 mall-frontend 静态文件（端口 5173）
 * 2. 将 /api 请求反向代理到 Spring Boot（127.0.0.1:8080），从而避免跨域
 *
 * 运行：node server.js
 * 可用环境变量：PORT（默认 5173）、API_TARGET（默认 http://127.0.0.1:8080）
 */
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 5173);
const API_TARGET = process.env.API_TARGET || 'http://127.0.0.1:8080';
const target = new URL(API_TARGET);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function proxy(req, res) {
  const client = target.protocol === 'https:' ? https : http;
  const headers = { ...req.headers, host: target.host };
  const upstream = client.request(
    {
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port || (target.protocol === 'https:' ? 443 : 80),
      method: req.method,
      path: req.url,
      headers,
      timeout: 20000,
    },
    (upstreamRes) => {
      const responseHeaders = { ...upstreamRes.headers };
      delete responseHeaders['transfer-encoding'];
      res.writeHead(upstreamRes.statusCode || 502, responseHeaders);
      upstreamRes.pipe(res);
    },
  );

  upstream.on('timeout', () => {
    upstream.destroy(new Error('upstream timeout'));
  });
  upstream.on('error', (error) => {
    console.error(`[proxy] ${req.method} ${req.url} -> ${error.message}`);
    if (!res.headersSent) {
      sendJson(res, 502, {
        code: 502,
        message: '前端代理无法连接后端，请先启动 mall-backend（默认 8080 端口）',
        data: null,
        timestamp: Date.now(),
      });
    } else {
      res.end();
    }
  });

  req.pipe(upstream);
}

function serveStatic(req, res) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, `http://${req.headers.host}`).pathname);
  } catch (error) {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }
  if (pathname === '/') pathname = '/index.html';

  const filePath = path.normalize(path.join(ROOT, pathname));
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (error, stats) => {
    if (error || !stats.isFile()) {
      // Hash 路由不需要服务端回退，但为直接访问 /products 之类的地址留一个兜底
      if (!path.extname(pathname)) {
        return sendFile(path.join(ROOT, 'index.html'), res);
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }
    sendFile(filePath, res);
  });
}

function sendFile(filePath, res) {
  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(500);
      res.end('Read file failed');
      return;
    }
    const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  if (req.url.startsWith('/api/') || req.url === '/api') {
    proxy(req, res);
    return;
  }
  serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log('');
  console.log('  饷店前端已启动');
  console.log(`  页面地址   http://localhost:${PORT}`);
  console.log(`  接口代理   /api  ->  ${API_TARGET}`);
  console.log('  请确保 mall-backend 已在 8080 端口运行');
  console.log('');

  const health = http.get(`${API_TARGET}/api/products/hot?limit=1`, { timeout: 2500 }, (response) => {
    response.resume();
    if (response.statusCode === 200) {
      console.log('  后端连接正常 ✓');
    } else {
      console.log(`  后端返回 HTTP ${response.statusCode}，请检查服务状态`);
    }
  });
  health.on('timeout', () => { health.destroy(); console.log('  后端连接超时，请确认已启动'); });
  health.on('error', () => console.log('  后端未连接，请先启动 mall-backend'));
});
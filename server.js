/* ============================================================
 * server.js — 零依赖开发服务器
 * 用法:  npm run dev       (构建 + 监听文章变化自动重建 + 本地预览)
 *        npm run preview   (仅预览, 不监听)
 * 访问:  http://127.0.0.1:8138
 * ============================================================ */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from './build.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, 'dist');
const POSTS_DIR = path.join(ROOT, 'posts');
const PORT = Number(process.env.PORT || 8138);
const WATCH = !process.argv.includes('--no-watch');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  try {
    let urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (urlPath === '/') urlPath = '/index.html';
    // 路径穿越防护
    const filePath = path.normalize(path.join(DIST, urlPath));
    if (!filePath.startsWith(DIST + path.sep) && filePath !== DIST) {
      res.writeHead(403); res.end('Forbidden'); return;
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      // 404 页
      const notFound = path.join(DIST, '404.html');
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(fs.existsSync(notFound) ? fs.readFileSync(notFound) : '404 Not Found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(fs.readFileSync(filePath));
  } catch (e) {
    res.writeHead(500); res.end('Server Error: ' + e.message);
  }
});

/* ---------- watch: 文章/配置/源码变化自动重建 ---------- */
function startWatch() {
  let timer = null;
  const rebuild = () => {
    try { build(); } catch (e) { console.error('❌ 构建失败:', e.message); }
  };
  const watchers = [POSTS_DIR, path.join(ROOT, 'src'), path.join(ROOT, 'config.json'), path.join(ROOT, 'projects.json')];
  for (const target of watchers) {
    if (!fs.existsSync(target)) continue;
    fs.watch(target, { recursive: fs.statSync(target).isDirectory() }, () => {
      clearTimeout(timer);
      timer = setTimeout(rebuild, 150); // 防抖
    });
  }
  console.log('👀 已监听 posts/ 与 src/, 文章或样式变化将自动重建…');
}

try { build(); } catch (e) {
  console.error('❌ 首次构建失败:', e.message);
  process.exit(1);
}
server.listen(PORT, '127.0.0.1', () => {
  console.log(`🌐 博客已启动: http://127.0.0.1:${PORT}`);
  console.log(`   dist/ 目录: ${DIST}`);
  if (WATCH) startWatch(); else console.log('   (--no-watch: 不监听变化)');
});

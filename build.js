/* ============================================================
 * build.js — EchoLu 博客构建脚本 (零运行时依赖, Node >= 18)
 *
 * 用法:  node build.js       (或 npm run build)
 *        node build.js --watch (开发模式: 监听文章变化自动重建)
 * 输入:  posts/*.md (frontmatter + Markdown)
 * 输出:  dist/       (整个静态网站, 直接部署)
 *
 * 功能: 代码高亮 / 行号 / 封面 / 相关文章 / JSON-LD / OG / RSS / sitemap /
 *       PWA (manifest + service worker + 自动生成图标) / robots.txt
 * ============================================================ */
import { marked } from 'marked';
import hljs from 'highlight.js';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
const POSTS_DIR = path.join(ROOT, 'posts');
const DIST = path.join(ROOT, 'dist');
const RUN_DIRECTLY = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

/* ---------------- 配置 ---------------- */
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));

/* ---------------- 小工具 ---------------- */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function slugify(s) {
  return String(s).toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-')   // 保留中文, 其余转 '-'
    .replace(/^-+|-+$/g, '') || 'section';
}

// 按本地时区解析 YYYY-MM-DD, 避免 UTC 偏移导致日期差一天
function parseLocalDate(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, m - 1, d);
}

// 本地时区 YYYY-MM-DD (避免 ISO/UTC 偏移差一天)
function isoLocal(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function fmtDate(d) {
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

function readingTime(text) {
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const words = (text.match(/[A-Za-z0-9]+/g) || []).length;
  return Math.max(1, Math.round(cjk / 350 + words / 200));
}

// Markdown 正文 -> 纯文本 (用于搜索索引)
function toPlainText(md) {
  return md
    .replace(/```[\s\S]*?```/g, ' ')                 // 代码块
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')        // 图片
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')         // 链接
    .replace(/`([^`]+)`/g, '$1')                     // 行内代码
    .replace(/^#{1,6}\s*/gm, '')                     // 标题
    .replace(/^\s*[-*+]\s+/gm, ' ')                  // 无序列表
    .replace(/^\s*\d+\.\s+/gm, ' ')                  // 有序列表
    .replace(/^\s*>\s?/gm, '')                       // 引用
    .replace(/^[-*_]{3,}\s*$/gm, ' ')                // 分隔线
    .replace(/[*_~]+/g, '')                          // 强调
    .replace(/\|/g, ' ')                             // 表格
    .replace(/\s+/g, ' ').trim();
}

/* ---------------- frontmatter 解析 + 校验 ---------------- */
function parseFrontmatter(raw) {
  const m = raw.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (!m) return { meta: {}, body: raw };
  const meta = {};
  for (const line of m[1].split('\n')) {
    const mm = line.match(/^([\w-]+):\s*(.*)$/);
    if (!mm) continue;
    let v = mm[2].trim();
    if (v.startsWith('[') && v.endsWith(']')) {
      v = v.slice(1, -1).split(',').map(x => x.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
    } else {
      v = v.replace(/^['"]|['"]$/g, '');
    }
    meta[mm[1]] = v;
  }
  return { meta, body: raw.slice(m[0].length) };
}

/* ---------------- Markdown 渲染 (构建期高亮 + 行号) ---------------- */
function renderMarkdown(md) {
  const toc = [];
  const renderer = new marked.Renderer();

  renderer.code = ({ text, lang }) => {
    let html;
    try {
      html = (lang && hljs.getLanguage(lang))
        ? hljs.highlight(text, { language: lang }).value
        : hljs.highlightAuto(text).value;
    } catch {
      html = esc(text);
    }
    // 行号: 按行包装, 行号由 CSS counter 生成 (不污染复制内容)
    const lines = html.split('\n');
    if (lines.length && lines[lines.length - 1] === '') lines.pop();
    const numbered = lines.map(l => `<div class="cl">${l || '\u00a0'}</div>`).join('');
    const langLabel = esc(lang || 'text');
    return `<div class="codeblock"><div class="code-head"><span class="dots"><i></i><i></i><i></i></span>` +
      `<span class="lang">${langLabel}</span><button class="copy" type="button">复制</button></div>` +
      `<pre><code class="hljs language-${langLabel}">${numbered}</code></pre></div>`;
  };

  renderer.heading = ({ depth, text, tokens }) => {
    let inner;
    try { inner = marked.Parser.parseInline(tokens); } catch { inner = text; }
    const plain = (tokens || []).map(t => t.raw || t.text || '').join('')
      .replace(/[*_`~]/g, '').trim();
    const label = plain || text.replace(/[*_`~]/g, '').trim();
    const id = slugify(label);
    if (depth === 2 || depth === 3) toc.push({ id, text: label, depth });
    return `<h${depth} id="${esc(id)}">${inner}</h${depth}>`;
  };

  const html = marked.parse(md, { renderer, gfm: true, breaks: false });
  return { html, toc };
}

/* ---------------- 读取文章 ---------------- */
function loadPosts() {
  const files = fs.readdirSync(POSTS_DIR)
    .filter(f => f.endsWith('.md') && !f.startsWith('_'));
  const posts = files.map((file) => {
    const raw = fs.readFileSync(path.join(POSTS_DIR, file), 'utf8');
    const { meta, body } = parseFrontmatter(raw);
    const fileM = file.match(/^(\d{4}-\d{2}-\d{2})-(.+)\.md$/);
    if (!fileM) console.warn(`⚠️  文件名不规范 (应为 YYYY-MM-DD-标题.md): ${file}`);
    const date = meta.date ? parseLocalDate(meta.date) : (fileM ? parseLocalDate(fileM[1]) : new Date());
    if (!meta.date) console.warn(`⚠️  ${file}: 缺少 frontmatter date, 已使用文件名日期`);
    const slug = meta.slug || (fileM ? fileM[2] : file.replace(/\.md$/, ''));
    const tags = Array.isArray(meta.tags) ? meta.tags : [];
    const { html, toc } = renderMarkdown(body);
    const plain = toPlainText(body);
    const cover = meta.cover && !String(meta.cover).startsWith('http')
      ? String(meta.cover).replace(/^\.?\//, '') : (meta.cover || '');
    return {
      slug, file, date, html, toc, plain, cover,
      title: meta.title || slug,
      tags,
      category: meta.category || '未分类',
      summary: meta.summary || plain.slice(0, 110) + (plain.length > 110 ? '…' : ''),
      featured: meta.featured === 'true' || meta.featured === true,
      minutes: readingTime(plain),
      cjkChars: (plain.match(/[\u4e00-\u9fff]/g) || []).length,
      updated: meta.updated ? parseLocalDate(meta.updated) : null,
    };
  });
  posts.sort((a, b) => b.date - a.date);
  return posts;
}

/* ---------------- 相关文章 (标签相似度) ---------------- */
function relatedPosts(p, posts, n = 3) {
  return posts
    .filter(x => x.slug !== p.slug)
    .map(x => ({ p: x, s: x.tags.filter(t => p.tags.includes(t)).length }))
    .filter(x => x.s > 0)
    .sort((a, b) => b.s - a.s || (b.p.date - a.p.date))
    .slice(0, n)
    .map(x => x.p);
}

/* ---------------- 布局 ---------------- */
const NAV = [
  ['index.html', '首页'],
  ['categories.html', '分类'],
  ['projects.html', '项目'],
  ['archive.html', '归档'],
  ['tags.html', '标签'],
  ['about.html', '关于'],
];

function layout({ title, desc, body, active, base = '', url = '', extraHead = '', footerExtra = '', og = {} }) {
  const navLinks = NAV.map(([file, label]) =>
    `<a href="${base}${file}"${file === active ? ' class="active"' : ''}>${label}</a>`).join('');
  const themeInit = `<script>(function(){try{var t=localStorage.getItem('blog-theme');` +
    `if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))` +
    `document.documentElement.setAttribute('data-theme','dark');}catch(e){}})();</script>`;
  const canonical = url ? `${cfg.domain}/${url}` : cfg.domain;
  const ogTags = og.image
    ? `<meta property="og:image" content="${esc(og.image)}">
  <meta name="twitter:card" content="summary_large_image">`
    : `<meta name="twitter:card" content="summary">`;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="${og.type || 'website'}">
<meta property="og:site_name" content="${esc(cfg.title)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(canonical)}">
${ogTags}
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
${themeInit}
<link rel="icon" href="${base}favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${base}icon-192.png">
<link rel="manifest" href="${base}manifest.webmanifest">
<meta name="theme-color" content="#0071e3">
<link rel="stylesheet" href="${base}style.css">
<link rel="alternate" type="application/rss+xml" title="${esc(cfg.title)}" href="${base}rss.xml">
${extraHead}
</head>
<body>
<nav>
  <div class="nav-inner">
    <a class="brand" href="${base}index.html">
      <span class="logo-dot">${esc(cfg.avatarText)}</span>${esc(cfg.title)}
    </a>
    <div class="nav-links">${navLinks}</div>
    <button id="theme-toggle" title="切换深浅色" aria-label="切换深浅色">🌙</button>
  </div>
</nav>
<main>${body}</main>
<footer>
  <span>© ${new Date().getFullYear()} ${esc(cfg.author)} · ${esc(cfg.footer)}</span>
  <span><a href="${base}rss.xml">RSS 订阅</a> · <a href="${base}about.html">关于</a></span>
</footer>
<button id="to-top" title="回到顶部" aria-label="回到顶部">↑</button>
<script>/* 主题切换 + 返回顶部 */
(function(){
  var b=document.getElementById('theme-toggle'),d=document.documentElement;
  function sync(){var dark=d.getAttribute('data-theme')==='dark';b.textContent=dark?'☀️':'🌙';}
  b.addEventListener('click',function(){
    var dark=d.getAttribute('data-theme')==='dark';
    d.setAttribute('data-theme',dark?'light':'dark');
    try{localStorage.setItem('blog-theme',dark?'light':'dark');}catch(e){}
    sync();
  });
  sync();
  var top=document.getElementById('to-top');
  window.addEventListener('scroll',function(){
    top.classList.toggle('show',window.scrollY>600);
  },{passive:true});
  top.addEventListener('click',function(){window.scrollTo({top:0,behavior:'smooth'});});
  /* PWA 注册 (仅 HTTP, 本地预览不注册) */
  if('serviceWorker' in navigator && /^https?:$/.test(location.protocol) &&
     !/^(127\.0\.0\.1|localhost)$/.test(location.hostname)){
    window.addEventListener('load',function(){navigator.serviceWorker.register('${base}sw.js').catch(function(){});});
  }
})();</script>
${footerExtra}
</body>
</html>`;
}

/* ---------------- JSON-LD ---------------- */
function jsonLd(obj) {
  return `<script type="application/ld+json">${JSON.stringify(obj)}</script>`;
}

function manifest(posts) {
  return posts.map(p => ({
    slug: p.slug, title: p.title, url: `posts/${p.slug}.html`,
    date: isoLocal(p.date), dateText: fmtDate(p.date),
    tags: p.tags, category: p.category, summary: p.summary,
    minutes: p.minutes, featured: p.featured,
    cover: p.cover || '', text: p.plain.slice(0, 600),
  }));
}

/* ---------- 首页 ---------- */
function buildIndex(posts) {
  const hero = `<section class="hero">
    <h1>${esc(cfg.title)}</h1>
    <p>${esc(cfg.subtitle)}</p>
    <div class="avatar-line">
      <span class="avatar" style="background:${esc(cfg.avatarColor)}">${esc(cfg.avatarText)}</span>
      <span>${esc(cfg.author)} · <a href="about.html">关于我</a></span>
    </div>
  </section>`;
  const toolbar = `<section class="toolbar">
    <div class="search-box"><span class="icon">🔍</span>
      <input id="search" placeholder="搜索文章、标签或内容…  (⌘K)" autocomplete="off"></div>
    <div class="chips" id="chips"></div>
  </section>`;
  const body = hero + toolbar +
    `<section class="hot" id="hot" hidden></section>` +
    `<div class="count-line" id="count"></div>` +
    `<section class="post-list" id="list"></section>
    <div class="empty hidden" id="empty">没有找到匹配的文章 🙈</div>
    <script>window.__POSTS__ = ${JSON.stringify(manifest(posts))};</script>`;
  const ld = jsonLd({
    '@context': 'https://schema.org', '@type': 'WebSite',
    name: cfg.title, description: cfg.description, url: cfg.domain,
    author: { '@type': 'Person', name: cfg.author },
  });
  return layout({
    title: `${cfg.title} — ${cfg.subtitle}`,
    desc: cfg.description,
    body, active: 'index.html', url: 'index.html',
    extraHead: ld,
    footerExtra: `<script src="app.js"></script>`,
  });
}

/* ---------- 文章页 ---------- */
function buildPost(p, posts, i) {
  const tocItems = p.toc.map(t =>
    `<li><a class="lvl-${t.depth}" href="#${esc(t.id)}">${esc(t.text)}</a></li>`).join('');
  const toc = `<nav class="toc" aria-label="目录">
    <div class="toc-title">目录</div><ul>${tocItems || '<li><span style="color:var(--text-secondary)">无</span></li>'}</ul>
    <div class="aside-hot" id="aside-hot"></div>
  </nav>`;
  const tocMobile = `<details class="toc-mobile"><summary>📑 目录</summary><ul style="list-style:none;padding-left:6px">${tocItems}</ul></details>`;
  const tags = p.tags.map(t => `<a href="../tags.html#${encodeURIComponent(t)}">#${esc(t)}</a>`).join('');
  const newer = posts[i - 1], older = posts[i + 1];
  const pager = `<div class="pager">
    ${newer ? `<a href="${newer.slug}.html"><span class="dir">← 更新</span>${esc(newer.title)}</a>` : '<span></span>'}
    ${older ? `<a href="${older.slug}.html"><span class="dir">更早 →</span>${esc(older.title)}</a>` : ''}
  </div>`;
  const updated = p.updated ? `<span title="更新于 ${fmtDate(p.updated)}">· 更新于 ${fmtDate(p.updated)}</span>` : '';
  const cover = p.cover
    ? `<img class="cover-hero" src="${esc(p.cover)}" alt="${esc(p.title)}" loading="eager">`
    : `<div class="cover-hero placeholder"></div>`;
  // 相关阅读
  const related = relatedPosts(p, posts);
  const relatedHtml = related.length ? `<section class="related">
    <h3>相关阅读</h3>
    ${related.map(r => `<a class="rel-item" href="${r.slug}.html">
      <span class="rel-title">${esc(r.title)}</span>
      <span class="rel-meta">${fmtDate(r.date)} · ${r.minutes} 分钟</span>
    </a>`).join('')}
  </section>` : '';
  const head = `<section class="post-head">
    <a class="back" href="../index.html">← 返回列表</a>
    <h1>${esc(p.title)}</h1>
    <div class="meta">
      <span>${fmtDate(p.date)}</span><span>${p.minutes} 分钟阅读</span><span>${esc(p.category)}</span>
      ${updated}<span id="views"></span>
    </div>
    <div class="tags">${tags}</div>
    <div class="divider"></div>
  </section>`;
  const share = `<div class="share-bar">
    <span>分享:</span>
    <button id="share-link" type="button">复制链接</button>
    <a id="share-weibo" href="#" target="_blank" rel="noopener">微博</a>
    <a id="share-x" href="#" target="_blank" rel="noopener">X</a>
  </div>`;
  const body = `<div class="article-wrap">
    <article>
      ${head}
      ${cover}
      <div class="article">${p.html}</div>
      <div class="post-foot">
        <div class="tags">标签: ${tags}</div>
        ${share}
        ${relatedHtml}
        ${pager}
      </div>
    </article>
    <aside>${tocMobile}${toc}</aside>
  </div>`;
  const pageUrl = `posts/${p.slug}.html`;
  const ogImage = p.cover ? `${cfg.domain}/posts/${p.cover}` : `${cfg.domain}/icon-512.png`;
  const ld = jsonLd({
    '@context': 'https://schema.org', '@type': 'BlogPosting',
    headline: p.title, description: p.summary,
    image: ogImage, url: `${cfg.domain}/${pageUrl}`,
    datePublished: p.date.toISOString(),
    dateModified: (p.updated || p.date).toISOString(),
    author: { '@type': 'Person', name: cfg.author },
    publisher: { '@type': 'Organization', name: cfg.author, logo: { '@type': 'ImageObject', url: `${cfg.domain}/icon-192.png` } },
    wordCount: p.cjkChars,
    keywords: p.tags.join(', '),
  });
  return layout({
    title: `${p.title} — ${cfg.title}`,
    desc: p.summary,
    body, active: 'index.html', base: '../', url: pageUrl,
    extraHead: `<link rel="stylesheet" href="../hljs.css"><script>window.__SLUG__ = ${JSON.stringify(p.slug)};</script><script>window.__ALL__ = ${JSON.stringify(posts.map(x => ({ slug: x.slug, title: x.title, url: x.slug + '.html' })))};</script>${ld}`,
    footerExtra: `<script src="../post.js"></script>`,
    og: { type: 'article', image: ogImage },
  });
}

/* ---------- 归档 ---------- */
function buildArchive(posts) {
  const byYear = new Map();
  for (const p of posts) {
    const y = p.date.getFullYear();
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y).push(p);
  }
  const years = [...byYear.keys()].sort((a, b) => b - a);
  const list = years.map(y => `<h2 class="archive-year">${y}</h2>
    <ul class="archive-list">${byYear.get(y).map(p => `<li>
      <span class="date">${String(p.date.getMonth() + 1).padStart(2, '0')}-${String(p.date.getDate()).padStart(2, '0')}</span>
      <a href="posts/${p.slug}.html">${esc(p.title)}</a>
    </li>`).join('')}</ul>`).join('');
  const body = `<section class="page-head"><h1>归档</h1><p>共 ${posts.length} 篇文章 · ${posts.reduce((s, p) => s + p.cjkChars, 0).toLocaleString()} 字 · 按年份归档</p></section>${list}`;
  return layout({ title: `归档 — ${cfg.title}`, desc: '全部文章归档', body, active: 'archive.html', url: 'archive.html' });
}

/* ---------- 标签 ---------- */
function buildTags(posts) {
  const tagMap = new Map();
  for (const p of posts) for (const t of p.tags) {
    if (!tagMap.has(t)) tagMap.set(t, []);
    tagMap.get(t).push(p);
  }
  const tags = [...tagMap.keys()].sort((a, b) => tagMap.get(b).length - tagMap.get(a).length);
  const chips = `<div class="chips" id="tag-chips">${tags.map(t =>
    `<button class="chip" data-tag="${esc(t)}">${esc(t)}<span class="n">${tagMap.get(t).length}</span></button>`).join('')}</div>`;
  const sections = tags.map(t => `<section class="tag-section" data-section="${esc(t)}">
    <h2>${esc(t)} <span>${tagMap.get(t).length} 篇</span></h2>
    <ul class="archive-list">${tagMap.get(t).map(p => `<li>
      <span class="date">${fmtDate(p.date)}</span>
      <a href="posts/${p.slug}.html">${esc(p.title)}</a>
    </li>`).join('')}</ul>
  </section>`).join('');
  const body = `<section class="page-head"><h1>标签</h1><p>${tags.length} 个标签 · 点击筛选</p></section>${chips}${sections}
  <script>/* 标签页筛选 */
  (function(){
    var chips=document.getElementById('tag-chips');
    if(!chips)return;
    chips.addEventListener('click',function(e){
      var b=e.target.closest('.chip'); if(!b)return;
      var on=b.classList.toggle('active');
      document.querySelectorAll('.tag-section').forEach(function(s){
        s.style.display=(!on||s.dataset.section===b.dataset.tag)?'':'none';
      });
    });
  })();</script>`;
  return layout({ title: `标签 — ${cfg.title}`, desc: '文章标签索引', body, active: 'tags.html', url: 'tags.html' });
}

/* ---------- 分类页 ---------- */
function buildCategories(posts) {
  const catMap = new Map();
  for (const p of posts) {
    if (!catMap.has(p.category)) catMap.set(p.category, []);
    catMap.get(p.category).push(p);
  }
  const cats = [...catMap.keys()].sort((a, b) => catMap.get(b).length - catMap.get(a).length);
  const chips = `<div class="chips" id="cat-chips">${cats.map(c =>
    `<button class="chip" data-cat="${esc(c)}">${esc(c)}<span class="n">${catMap.get(c).length}</span></button>`).join('')}</div>`;
  const sections = cats.map(c => `<section class="tag-section" data-section="${esc(c)}">
    <h2>${esc(c)} <span>${catMap.get(c).length} 篇</span></h2>
    <ul class="archive-list">${catMap.get(c).map(p => `<li>
      <span class="date">${fmtDate(p.date)}</span>
      <a href="posts/${p.slug}.html">${esc(p.title)}</a>
    </li>`).join('')}</ul>
  </section>`).join('');
  const body = `<section class="page-head"><h1>分类</h1><p>${cats.length} 个分区 · 技术记录按主题归类</p></section>${chips}${sections}
  <script>/* 分类页筛选 */
  (function(){
    var chips=document.getElementById('cat-chips');
    if(!chips)return;
    chips.addEventListener('click',function(e){
      var b=e.target.closest('.chip'); if(!b)return;
      var on=b.classList.toggle('active');
      document.querySelectorAll('.tag-section').forEach(function(s){
        s.style.display=(!on||s.dataset.section===b.dataset.cat)?'':'none';
      });
    });
  })();</script>`;
  return layout({ title: `分类 — ${cfg.title}`, desc: '文章分类导航', body, active: 'categories.html', url: 'categories.html' });
}

/* ---------- 项目经历页 ---------- */
function buildProjects() {
  let list = [];
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'projects.json'), 'utf8'));
    list = Array.isArray(raw.projects) ? raw.projects : [];
  } catch (e) {
    console.warn('⚠️  projects.json 读取失败:', e.message);
  }
  // 名称 hash -> 渐变配色, 每张卡片独一无二
  function hueOf(s) {
    let h = 0;
    for (const ch of String(s)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
    return h % 360;
  }
  const cards = list.sort((a, b) => (b.featured - a.featured) || (b.year > a.year ? 1 : -1)).map(p => {
    const hue = hueOf(p.name);
    const tech = (p.tech || []).map(t => `<span class="p-tech">${esc(t)}</span>`).join('');
    const hl = (p.highlights || []).map(h => `<li>${esc(h)}</li>`).join('');
    const links = [];
    if (p.links && p.links.github) links.push(`<a class="p-link" href="${esc(p.links.github)}" target="_blank" rel="noopener">GitHub ↗</a>`);
    if (p.links && p.links.demo) links.push(`<a class="p-link" href="${esc(p.links.demo)}" target="_blank" rel="noopener">在线预览 ↗</a>`);
    return `<article class="proj-card">
      <div class="proj-banner" style="background:linear-gradient(135deg, hsl(${hue} 75% 55%), hsl(${(hue + 50) % 360} 80% 45%))">
        <span class="proj-name">${esc(p.name)}</span>
        ${p.en ? `<span class="proj-en">${esc(p.en)}</span>` : ''}
        ${p.featured ? '<span class="proj-flag">★ 重点</span>' : ''}
        ${p.year ? `<span class="proj-year">${esc(p.year)}</span>` : ''}
      </div>
      <div class="proj-body">
        <p class="proj-desc">${esc(p.desc)}</p>
        ${tech ? `<div class="proj-tech">${tech}</div>` : ''}
        ${hl ? `<ul class="proj-hl">${hl}</ul>` : ''}
        ${links.length ? `<div class="proj-links">${links.join('')}</div>` : ''}
      </div>
    </article>`;
  }).join('');
  const body = `<section class="page-head"><h1>项目经历</h1><p>${list.length} 个项目 · 面试官请点这里 👇</p></section>
  <div class="proj-grid">${cards || '<p class="empty">暂无项目, 编辑 projects.json 添加</p>'}</div>`;
  return layout({ title: `项目 — ${cfg.title}`, desc: `${cfg.author} 的项目经历`, body, active: 'projects.html', url: 'projects.html' });
}

/* ---------- 关于 ---------- */
function buildAbout() {
  const social = [];
  if (cfg.social.github) social.push(`<a href="${esc(cfg.social.github)}" target="_blank" rel="noopener">GitHub</a>`);
  if (cfg.social.email) social.push(`<a href="mailto:${esc(cfg.social.email)}">邮箱</a>`);
  const body = `<section class="page-head"><h1>关于</h1><p>${esc(cfg.subtitle)}</p></section>
  <div class="about-card">
    <span class="avatar" style="background:${esc(cfg.avatarColor)}">${esc(cfg.avatarText)}</span>
    <div>
      <h2>${esc(cfg.author)}</h2>
      <div class="desc">${esc(cfg.about)}</div>
      <div class="social-links">${social.join('')}</div>
    </div>
  </div>
  <section class="page-head" style="padding-top:0">
    <h2 style="font-size:20px;margin-bottom:10px">本站信息</h2>
    <p style="color:var(--text-secondary)">纯静态博客 · Markdown 写作 · Node 构建生成静态 HTML · 零 CDN 依赖 · 支持深色模式 / RSS / 搜索 / 标签归档 / PWA 离线</p>
  </section>`;
  const ld = jsonLd({
    '@context': 'https://schema.org', '@type': 'Person',
    name: cfg.author, url: cfg.domain, description: cfg.about.slice(0, 200),
    sameAs: Object.values(cfg.social || {}).filter(Boolean),
  });
  return layout({
    title: `关于 — ${cfg.title}`, desc: `关于 ${cfg.author}`,
    body, active: 'about.html', url: 'about.html', extraHead: ld,
  });
}

/* ---------- 404 ---------- */
function build404() {
  const body = `<section class="notfound">
    <div class="code">404</div>
    <p>页面不存在或已被移动</p>
    <a class="btn" href="index.html">回到首页</a>
  </section>`;
  return layout({ title: `404 — ${cfg.title}`, desc: '页面不存在', body });
}

/* ---------- RSS ---------- */
function buildRSS(posts) {
  const items = posts.map(p => `  <item>
    <title>${esc(p.title)}</title>
    <link>${cfg.domain}/posts/${p.slug}.html</link>
    <guid>${cfg.domain}/posts/${p.slug}.html</guid>
    <pubDate>${p.date.toUTCString()}</pubDate>
    <description>${esc(p.summary)}</description>
  </item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>${esc(cfg.title)}</title>
  <link>${cfg.domain}</link>
  <description>${esc(cfg.description)}</description>
  <language>zh-cn</language>
${items}
</channel>
</rss>`;
}

/* ---------- sitemap / robots ---------- */
function buildSitemap(posts) {
  const urls = ['', 'about.html', 'archive.html', 'categories.html', 'projects.html', 'tags.html']
    .map(u => `  <url><loc>${cfg.domain}/${u}</loc></url>`)
    .concat(posts.map(p => `  <url><loc>${cfg.domain}/posts/${p.slug}.html</loc></url>`))
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;
}

function buildRobots() {
  return `User-agent: *
Allow: /

Sitemap: ${cfg.domain}/sitemap.xml
`;
}

/* ---------- PWA: manifest + 图标 + service worker ---------- */
function buildManifest() {
  return JSON.stringify({
    name: cfg.title, short_name: cfg.author,
    description: cfg.description,
    start_url: './index.html', scope: './',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0071e3',
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }, null, 2);
}

// 程序化生成 PNG 图标 (圆角渐变 + 白色圆点装饰, 无字体依赖)
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function makeIconPNG(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const r = size * 0.22;
  const grad = (x, y) => {
    const t = (x + y) / (size * 2);
    return [0x29 + (0x00 - 0x29) * t, 0x97 + (0x71 - 0x97) * t, 0xff + (0xe3 - 0xff) * t];
  };
  let o = 0;
  for (let y = 0; y < size; y++) {
    raw[o++] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      // 圆角矩形距离场 (SDF)
      const qx = Math.max(Math.abs(x + 0.5 - size / 2) - (size / 2 - r), 0);
      const qy = Math.max(Math.abs(y + 0.5 - size / 2) - (size / 2 - r), 0);
      const d = Math.sqrt(qx * qx + qy * qy) - r;
      let alpha = clamp(0.5 - d, 0, 1);
      if (alpha <= 0) { raw[o++] = 0; raw[o++] = 0; raw[o++] = 0; raw[o++] = 0; continue; }
      const [cr, cg, cb] = grad(x, y);
      // 装饰: 白色圆点
      const dot = (dx, dy, rad) => Math.sqrt((x - dx) ** 2 + (y - dy) ** 2) < rad;
      let pr = cr, pg = cg, pb = cb;
      if (dot(size * 0.36, size * 0.34, size * 0.13)) { pr = pg = pb = 255; }
      else if (dot(size * 0.66, size * 0.66, size * 0.07)) { pr = pg = pb = 255; }
      const a = Math.round(alpha * 255);
      raw[o++] = pr; raw[o++] = pg; raw[o++] = pb; raw[o++] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

function buildSW(assets) {
  const cache = `echolu-blog-${Date.now()}`;
  return `/* service worker — 由 build.js 生成 */
const CACHE = ${JSON.stringify(cache)};
const ASSETS = ${JSON.stringify(assets)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  e.respondWith(
    caches.match(req).then(hit => {
      const fresh = fetch(req).then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => hit);
      return hit || fresh;
    })
  );
});`;
}

/* ---------------- 主流程 ---------------- */
export function build() {
  const t0 = Date.now();
  console.log('📦 构建中…');
  const posts = loadPosts();
  if (!posts.length) console.warn('⚠️  posts/ 目录下没有文章');

  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST, 'posts'), { recursive: true });

  // 静态资源
  fs.copyFileSync(path.join(SRC, 'style.css'), path.join(DIST, 'style.css'));
  fs.copyFileSync(path.join(SRC, 'app.js'), path.join(DIST, 'app.js'));
  fs.copyFileSync(path.join(SRC, 'post.js'), path.join(DIST, 'post.js'));
  fs.copyFileSync(path.join(SRC, 'favicon.svg'), path.join(DIST, 'favicon.svg'));
  fs.copyFileSync(
    path.join(ROOT, 'node_modules', 'highlight.js', 'styles', 'atom-one-dark.css'),
    path.join(DIST, 'hljs.css')
  );
  // 文章图片目录
  const imgSrc = path.join(POSTS_DIR, 'images');
  if (fs.existsSync(imgSrc)) {
    fs.cpSync(imgSrc, path.join(DIST, 'posts', 'images'), { recursive: true });
  }
  // PWA
  fs.writeFileSync(path.join(DIST, 'manifest.webmanifest'), buildManifest());
  fs.writeFileSync(path.join(DIST, 'icon-192.png'), makeIconPNG(192));
  fs.writeFileSync(path.join(DIST, 'icon-512.png'), makeIconPNG(512));

  // 页面
  fs.writeFileSync(path.join(DIST, 'index.html'), buildIndex(posts));
  fs.writeFileSync(path.join(DIST, 'archive.html'), buildArchive(posts));
  fs.writeFileSync(path.join(DIST, 'categories.html'), buildCategories(posts));
  fs.writeFileSync(path.join(DIST, 'projects.html'), buildProjects());
  fs.writeFileSync(path.join(DIST, 'tags.html'), buildTags(posts));
  fs.writeFileSync(path.join(DIST, 'about.html'), buildAbout());
  fs.writeFileSync(path.join(DIST, '404.html'), build404());
  fs.writeFileSync(path.join(DIST, 'rss.xml'), buildRSS(posts));
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), buildSitemap(posts));
  fs.writeFileSync(path.join(DIST, 'robots.txt'), buildRobots());
  posts.forEach((p, i) => {
    fs.writeFileSync(path.join(DIST, 'posts', `${p.slug}.html`), buildPost(p, posts, i));
  });

  // service worker (缓存全部页面与资源)
  const assets = ['/', '/index.html', '/style.css', '/app.js', '/post.js', '/favicon.svg',
    '/hljs.css', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png',
    ...posts.map(p => `/posts/${p.slug}.html`)];
  fs.writeFileSync(path.join(DIST, 'sw.js'), buildSW(assets));

  const totalChars = posts.reduce((s, p) => s + p.cjkChars, 0);
  console.log(`✅ 构建完成: ${posts.length} 篇文章 / ${totalChars.toLocaleString()} 字 / ${Date.now() - t0}ms → dist/`);
  return posts.length;
}

if (RUN_DIRECTLY) build();

/* ============================================================
 * app.js — 首页/列表页交互: 渲染文章列表、实时搜索、标签筛选
 * ============================================================ */
(function () {
  'use strict';

  const POSTS = window.__POSTS__ || [];
  const listEl = document.getElementById('list');
  const searchEl = document.getElementById('search');
  const chipsEl = document.getElementById('chips');
  const emptyEl = document.getElementById('empty');
  const countEl = document.getElementById('count');
  const hotEl = document.getElementById('hot');

  let activeTag = '';
  let activeCat = '';
  let query = '';

  /* ---------- 阅读统计 (localStorage) ---------- */
  function viewCount(slug) {
    try { return parseInt(localStorage.getItem('blog:views:' + slug), 10) || 0; } catch (e) { return 0; }
  }

  /* ---------- 高亮匹配 ---------- */
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function highlight(text, q) {
    const safe = esc(text);
    if (!q) return safe;
    let re;
    try { re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'); }
    catch (e) { return safe; }
    return safe.replace(re, '<mark>$1</mark>');
  }

  /* ---------- 渲染 ---------- */
  function renderChips() {
    // 分类行
    const catCounts = new Map();
    for (const p of POSTS) catCounts.set(p.category, (catCounts.get(p.category) || 0) + 1);
    const cats = [...catCounts.keys()];
    // 标签行
    const counts = new Map();
    for (const p of POSTS) for (const t of p.tags) counts.set(t, (counts.get(t) || 0) + 1);
    const tags = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a));
    chipsEl.innerHTML =
      '<div class="chip-group">' +
      '<button class="chip' + (activeCat ? '' : ' active') + '" data-cat="">全部</button>' +
      cats.map(c =>
        '<button class="chip' + (activeCat === c ? ' active' : '') + '" data-cat="' + esc(c) + '">' +
        esc(c) + '<span class="n">' + catCounts.get(c) + '</span></button>').join('') +
      '</div><div class="chip-group">' +
      '<button class="chip' + (activeTag ? '' : ' active') + '" data-tag="">全部标签</button>' +
      tags.map(t =>
        '<button class="chip' + (activeTag === t ? ' active' : '') + '" data-tag="' + esc(t) + '">' +
        esc(t) + '<span class="n">' + counts.get(t) + '</span></button>').join('') +
      '</div>';
    chipsEl.querySelectorAll('.chip').forEach(chip =>
      chip.addEventListener('click', () => {
        if (chip.dataset.cat !== undefined) activeCat = chip.dataset.cat;
        if (chip.dataset.tag !== undefined) activeTag = chip.dataset.tag;
        renderChips(); renderList();
      }));
  }

  function filtered() {
    const q = query.trim().toLowerCase();
    return POSTS.filter(p => {
      if (activeCat && p.category !== activeCat) return false;
      if (activeTag && !p.tags.includes(activeTag)) return false;
      if (!q) return true;
      return (p.title + ' ' + p.tags.join(' ') + ' ' + p.category + ' ' + p.summary + ' ' + (p.text || '')).toLowerCase().includes(q);
    });
  }

  function renderList() {
    const q = query.trim();
    const items = filtered();
    emptyEl.classList.toggle('hidden', items.length > 0);
    // 搜索结果计数
    if (countEl) {
      countEl.innerHTML = q || activeTag || activeCat
        ? '找到 <b>' + items.length + '</b> 篇文章' + (q ? ' (关键词: <b>' + esc(q) + '</b>)' : '')
        : '共 <b>' + POSTS.length + '</b> 篇文章';
    }
    if (!items.length) { listEl.innerHTML = ''; return; }
    const sorted = [...items].sort((a, b) =>
      (b.featured - a.featured) || (a.date < b.date ? 1 : -1));
    listEl.innerHTML = sorted.map(p => {
      const views = viewCount(p.slug);
      const tags = p.tags.map(t => '<a class="tag" href="tags.html#' + encodeURIComponent(t) + '">#' + esc(t) + '</a>').join('');
      const thumb = p.cover
        ? '<img class="cover-thumb" src="' + (/^https?:/i.test(p.cover) ? p.cover : 'posts/' + p.cover) + '" alt="" loading="lazy">'
        : '<span class="cover-thumb placeholder"></span>';
      return '<a class="post-item" href="' + p.url + '">' + thumb +
        '<div class="item-main">' +
        '<div class="title">' + (p.featured ? '<span class="badge-featured">置顶</span>' : '') + highlight(p.title, q) + '</div>' +
        '<div class="summary">' + highlight(p.summary, q) + '</div>' +
        '<div class="meta"><span>' + p.dateText + '</span><span>' + p.minutes + ' 分钟</span>' +
        '<span>' + esc(p.category) + '</span>' +
        (views ? '<span>👁 ' + views + ' 次阅读</span>' : '') +
        (tags ? '<span>' + tags + '</span>' : '') +
        '</div></div></a>';
    }).join('');
  }

  /* ---------- 热门文章 (基于本地阅读统计 Top3) ---------- */
  function renderHot() {
    if (!hotEl || !POSTS.length) return;
    const withViews = POSTS
      .map(p => ({ p, v: viewCount(p.slug) }))
      .filter(x => x.v > 0)
      .sort((a, b) => b.v - a.v)
      .slice(0, 3);
    if (!withViews.length) { hotEl.hidden = true; return; }
    hotEl.hidden = false;
    const medals = ['🥇', '🥈', '🥉'];
    hotEl.innerHTML = '<h2>热门文章</h2><div class="hot-row">' + withViews.map((x, i) =>
      '<a class="hot-card" href="' + x.p.url + '">' +
      '<div class="rank">' + medals[i] + ' ' + x.v + ' 次阅读</div>' +
      '<div class="ht">' + esc(x.p.title) + '</div>' +
      '<div class="hm">' + x.p.dateText + ' · ' + x.p.minutes + ' 分钟</div>' +
      '</a>').join('') + '</div>';
  }

  /* ---------- 事件 ---------- */
  searchEl.addEventListener('input', () => { query = searchEl.value; renderList(); });
  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      searchEl.focus();
      searchEl.select();
    }
    if (e.key === 'Escape' && document.activeElement === searchEl) {
      searchEl.value = ''; query = ''; renderList();
    }
  });
  // 支持从其他页面带标签参数跳转: ?tag=xxx
  const params = new URLSearchParams(location.search);
  const tagParam = params.get('tag');
  if (tagParam) activeTag = tagParam;

  renderChips();
  renderList();
  renderHot();
})();

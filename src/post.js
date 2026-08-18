/* ============================================================
 * post.js — 文章页交互: 阅读进度、TOC 高亮、代码复制、阅读统计
 * ============================================================ */
(function () {
  'use strict';

  /* ---------- 阅读进度条 ---------- */
  const progress = document.createElement('div');
  progress.id = 'progress';
  document.body.appendChild(progress);

  let ticking = false;
  function updateProgress() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - doc.clientHeight;
    progress.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + '%';
    ticking = false;
  }
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(updateProgress); }
  }, { passive: true });
  updateProgress();

  /* ---------- TOC 滚动高亮 ---------- */
  const tocLinks = [...document.querySelectorAll('.toc a, .toc-mobile a')];
  if (tocLinks.length) {
    const ids = tocLinks.map(a => a.getAttribute('href').slice(1));
    const heads = ids.map(id => document.getElementById(id)).filter(Boolean);
    function onScroll() {
      const y = window.scrollY + 130;
      let current = '';
      for (const h of heads) {
        if (h.offsetTop <= y) current = h.id;
      }
      tocLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + current));
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- 代码复制按钮 ---------- */
  document.querySelectorAll('.codeblock .copy').forEach(btn => {
    btn.addEventListener('click', () => {
      const code = btn.closest('.codeblock').querySelector('pre code');
      const text = code ? code.innerText : '';
      const done = () => {
        btn.textContent = '✓ 已复制';
        btn.classList.add('done');
        setTimeout(() => { btn.textContent = '复制'; btn.classList.remove('done'); }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
      } else {
        fallbackCopy(text, done);
      }
    });
  });
  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
    ta.remove();
  }

  /* ---------- 外部链接新窗口 ---------- */
  document.querySelectorAll('.article a').forEach(a => {
    if (/^https?:/i.test(a.getAttribute('href') || '')) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
    }
  });

  /* ---------- 本地阅读统计 ---------- */
  const slug = window.__SLUG__;
  if (slug) {
    let n = 0;
    try {
      n = (parseInt(localStorage.getItem('blog:views:' + slug), 10) || 0) + 1;
      localStorage.setItem('blog:views:' + slug, String(n));
    } catch (e) { /* 隐私模式等场景忽略 */ }
    const el = document.getElementById('views');
    if (el) el.textContent = '👁 ' + n + ' 次阅读';
  }

  /* ---------- 图片 Lightbox ---------- */
  const imgs = [...document.querySelectorAll('.article img')];
  if (imgs.length) {
    const lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.innerHTML = '<button class="lb-close" aria-label="关闭">×</button>' +
      '<img alt=""><div class="lb-caption"></div>' +
      '<button class="lb-nav lb-prev" aria-label="上一张">‹</button>' +
      '<button class="lb-nav lb-next" aria-label="下一张">›</button>';
    document.body.appendChild(lb);
    const lbImg = lb.querySelector('img');
    const lbCap = lb.querySelector('.lb-caption');
    let idx = 0;
    function show(i) {
      idx = (i + imgs.length) % imgs.length;
      const img = imgs[idx];
      lbImg.src = img.currentSrc || img.src;
      lbCap.textContent = (img.alt || '') + (imgs.length > 1 ? ` (${idx + 1}/${imgs.length})` : '');
    }
    imgs.forEach((img, i) => img.addEventListener('click', (e) => {
      e.preventDefault();
      show(i);
      lb.classList.add('open');
      document.body.style.overflow = 'hidden';
    }));
    function close() {
      lb.classList.remove('open');
      document.body.style.overflow = '';
    }
    lb.querySelector('.lb-close').addEventListener('click', close);
    lb.querySelector('.lb-prev').addEventListener('click', () => show(idx - 1));
    lb.querySelector('.lb-next').addEventListener('click', () => show(idx + 1));
    lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
    window.addEventListener('keydown', (e) => {
      if (!lb.classList.contains('open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(idx - 1);
      if (e.key === 'ArrowRight') show(idx + 1);
    });
  }

  /* ---------- 分享栏 ---------- */
  const shareLink = document.getElementById('share-link');
  if (shareLink) {
    const url = location.href;
    const title = document.title;
    const weibo = document.getElementById('share-weibo');
    const x = document.getElementById('share-x');
    if (weibo) weibo.href = 'https://service.weibo.com/share/share.php?url=' + encodeURIComponent(url) + '&title=' + encodeURIComponent(title);
    if (x) x.href = 'https://twitter.com/intent/tweet?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(title);
    shareLink.addEventListener('click', () => {
      const done = () => {
        shareLink.textContent = '✓ 已复制';
        shareLink.classList.add('done');
        setTimeout(() => { shareLink.textContent = '复制链接'; shareLink.classList.remove('done'); }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done).catch(() => fallbackCopy(url, done));
      } else fallbackCopy(url, done);
    });
  }

  /* ---------- 侧栏热门文章 (本地统计 Top3) ---------- */
  const asideHot = document.getElementById('aside-hot');
  if (asideHot && window.__ALL__) {
    const withViews = window.__ALL__
      .map(p => ({ p, v: (() => { try { return parseInt(localStorage.getItem('blog:views:' + p.slug), 10) || 0; } catch (e) { return 0; } })() }))
      .filter(x => x.v > 0)
      .sort((a, b) => b.v - a.v)
      .slice(0, 3);
    if (withViews.length) {
      asideHot.innerHTML = '<div class="ah-title">热门文章</div>' + withViews.map(x =>
        '<a href="' + x.p.url + '">' + x.p.title + ' <span style="opacity:.55">(' + x.v + ')</span></a>').join('');
    } else {
      asideHot.remove();
    }
  }
})();

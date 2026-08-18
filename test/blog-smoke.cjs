'use strict';
/* ============================================================
 * 博客冒烟测试: Node 桩环境真实执行 src/app.js (列表页渲染)
 * 运行: node test/blog-smoke.js
 * ============================================================ */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP = fs.readFileSync(path.join(__dirname, '..', 'src', 'app.js'), 'utf8');

/* ---------- 元素桩 ---------- */
class FakeEl {
  constructor() {
    this.listeners = {};
    this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
    this.dataset = {};
    this.value = '';
    this.innerHTML = '';
    this.hidden = false;
    this.children = [];
  }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  appendChild(c) { this.children.push(c); return c; }
  querySelectorAll() { return []; }
  querySelector() { return new FakeEl(); }
  focus() {} select() {}
}

/* ---------- localStorage 桩 ---------- */
const storage = {};
const fakeLocalStorage = {
  getItem(k) { return k in storage ? storage[k] : null; },
  setItem(k, v) { storage[k] = String(v); },
};

/* ---------- 测试数据 (与真实 manifest 结构一致) ---------- */
const POSTS = [
  { slug: 'git-commit-message', title: '写好 Git 提交信息', url: 'posts/git-commit-message.html', date: '2025-02-08', dateText: '2025年2月8日', tags: ['Git', '效率'], category: '工程实践', summary: '提交信息规范', minutes: 2, featured: true, cover: 'images/cover-git.svg', text: '提交信息是给未来同事看的' },
  { slug: 'js-array-tips', title: 'JavaScript 数组实用技巧', url: 'posts/js-array-tips.html', date: '2025-01-25', dateText: '2025年1月25日', tags: ['JavaScript', '效率'], category: '前端', summary: '数组操作技巧', minutes: 3, featured: false, cover: 'images/cover-js.svg', text: '数组技巧 10 则' },
  { slug: 'markdown-guide', title: 'Markdown 语法速览', url: 'posts/markdown-guide.html', date: '2025-01-12', dateText: '2025年1月12日', tags: ['markdown'], category: '写作', summary: '写作指南', minutes: 1, featured: false, cover: '', text: '写文章只需要一个 md 文件' },
];

const els = new Map();
function getEl(id) { if (!els.has(id)) els.set(id, new FakeEl()); return els.get(id); }

const sandbox = {
  console,
  window: null,
  document: {
    getElementById: getEl,
    createElement: () => new FakeEl(),
  },
  localStorage: fakeLocalStorage,
  location: { search: '', protocol: 'http:', hostname: '127.0.0.1' },
  URLSearchParams: class { constructor() { this.params = {}; } get(k) { return this.params[k] || null; } },
  navigator: {},
};
sandbox.window = sandbox;
sandbox.window.addEventListener = () => {};
sandbox.window.__POSTS__ = POSTS;
sandbox.window.scrollY = 0;
vm.createContext(sandbox);

/* 预置一些阅读量: git 5 次, js 3 次 */
fakeLocalStorage.setItem('blog:views:git-commit-message', '5');
fakeLocalStorage.setItem('blog:views:js-array-tips', '3');

vm.runInContext(APP, sandbox, { filename: 'app.js' });

let failures = 0;
function check(name, cond, extra) {
  if (cond) console.log(`  ✓ ${name}`);
  else { failures++; console.error(`  ✗ ${name}${extra ? ' — ' + extra : ''}`); }
}

const list = getEl('list').innerHTML;
const count = getEl('count').innerHTML;
const hot = getEl('hot');

console.log('博客列表页冒烟测试...');

check('渲染了 3 张卡片', (list.match(/class="post-item"/g) || []).length === 3, list.slice(0, 80));
check('有封面缩略图 (git)', list.includes('cover-thumb" src="posts/images/cover-git.svg"'), 'cover-thumb 未找到');
check('无封面文章使用渐变占位', list.includes('cover-thumb placeholder'), 'placeholder 未找到');
check('置顶徽标', list.includes('badge-featured'), '置顶徽标未找到');
check('本地阅读量显示', list.includes('👁 5 次阅读'), '阅读量未显示');
check('搜索结果计数初始为全部', count.includes('3') && count.includes('篇文章'), count);
check('热门文章区域已渲染', !hot.hidden && hot.innerHTML.includes('🥇'), hot.innerHTML.slice(0, 60));
check('热门按阅读量排序 (git 第一)', hot.innerHTML.indexOf('git-commit-message.html') < hot.innerHTML.indexOf('js-array-tips.html'), '');

// 触发一次搜索过滤
const search = getEl('search');
search.value = '数组';
(search.listeners.input || []).forEach(fn => fn());
const list2 = getEl('list').innerHTML;
check('搜索「数组」只显示 1 篇', (list2.match(/class="post-item"/g) || []).length === 1, list2.slice(0, 60));
check('搜索高亮 <mark>', list2.includes('<mark>数组</mark>'), '高亮未找到');
check('计数变为「找到 1 篇」', getEl('count').innerHTML.includes('找到 <b>1</b>'), getEl('count').innerHTML);

// 触发标签筛选 (全部 → Git)
const chips = getEl('chips');
if (chips.innerHTML.includes('data-tag="Git"')) {
  check('标签 chips 已生成 (Git)', chips.innerHTML.includes('data-tag="Git"'), '');
} else {
  check('标签 chips 已生成 (Git)', false, chips.innerHTML.slice(0, 60));
}
check('分类 chips 已生成 (前端/工程实践/写作)', ['前端', '工程实践', '写作'].every(c => chips.innerHTML.includes('data-cat="' + c + '"')), chips.innerHTML.slice(0, 120));

// 模拟点击「前端」分类 chip
const catBtn = { dataset: { cat: '前端' } };
(chips.listeners.click || []).forEach(fn => fn({ target: catBtn }));
const list3 = getEl('list').innerHTML;
check('点击「前端」分类只显示 1 篇', (list3.match(/class="post-item"/g) || []).length === 1 && list3.includes('js-array-tips'), list3.slice(0, 60));

console.log(failures === 0 ? '\n✅ 全部通过' : `\n❌ ${failures} 项失败`);
process.exit(failures === 0 ? 0 : 1);

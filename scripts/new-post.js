/* ============================================================
 * new-post.js — 新文章脚手架
 * 用法: npm run new "文章标题"
 * 生成: posts/YYYY-MM-DD-标题.md (带 frontmatter 模板)
 * ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const POSTS_DIR = path.join(ROOT, 'posts');

function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function slugify(s) {
  return String(s).trim()
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fff]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'untitled';
}

const title = process.argv[2];
if (!title) {
  console.log('用法:  npm run new "文章标题"');
  console.log('示例:  npm run new "我的第一篇文章"');
  process.exit(1);
}

const date = today();
const slug = slugify(title);
const filename = `${date}-${slug}.md`;
const filepath = path.join(POSTS_DIR, filename);

if (fs.existsSync(filepath)) {
  console.error(`⚠️  已存在: ${filename}`);
  process.exit(1);
}

const template = `---
title: ${title}
date: ${date}
tags: [标签1, 标签2]
category: 前端          # 可选: 前端 / 后端 / 算法 / 工程实践 / 写作 / 其他
summary: 一句话摘要,会显示在列表页和分享卡片上。
# cover: images/xxx.png   # 可选: 文章封面图 (16:9), 不填则用渐变占位封面
# featured: true          # 可选: 置顶
# updated: ${date}        # 可选: 更新日期, 会显示"更新于"并用于 SEO
---

## 开始写作

这里是正文。支持:

- **粗体** / *斜体* / \`行内代码\`
- 代码块(自动高亮):

\`\`\`js
console.log('Hello, World!');
\`\`\`

- [链接](https://example.com)、图片、表格、引用等完整 Markdown 语法
- 二级/三级标题会自动生成目录 (TOC)
`;

fs.writeFileSync(filepath, template, 'utf8');
console.log(`✅ 已创建: ${filename}`);
console.log(`   路径: ${filepath}`);
console.log('   编辑完成后运行 npm run build 即可发布');

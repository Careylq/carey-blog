# Carey 的技术博客

纯静态 Markdown 博客 · Apple 风格 · 零 CDN 依赖 · **国内部署友好**

这是一个「真正能上线」的博客:本地写 Markdown → `git push` → **Cloudflare Pages 自动构建发布**,别人就能通过公网地址访问。同时内置**项目经历页**与**文章分区导航**,适合技术记录与面试展示。

## 一、本地使用(30 秒上手)

```bash
npm install              # 首次安装构建依赖

npm run new "文章标题"    # ① 脚手架: 自动生成带 frontmatter 的文章文件
# 编辑 posts/YYYY-MM-DD-标题.md ...

npm run dev              # ② 一键开发: 构建 + 预览 + 监听自动重建
# 打开 http://127.0.0.1:8138

npm run build            # ③ 正式构建 (输出 dist/)
```

## 二、从零到上线(约 15 分钟)

### 第 1 步: 推送到 GitHub

```bash
cd blog
git init
git add .
git commit -m "init blog"
# 在 github.com 新建一个仓库 (如 carey-blog), 然后:
git remote add origin https://github.com/Careylq/carey-blog.git
git push -u origin main
```

### 第 2 步: 连接 Cloudflare Pages

1. 注册/登录 [dash.cloudflare.com](https://dash.cloudflare.com)(免费,支持国内手机号/邮箱)
2. 左侧菜单 → **Workers 和 Pages** → **创建** → **Pages** → **连接到 Git**
3. 授权 GitHub,选择刚推送的仓库
4. 构建设置:
   - **构建命令**: `npm install && npm run build`
   - **构建输出目录**: `dist`
5. 点「保存并部署」,等待约 1 分钟

### 第 3 步: 拿到你的公网地址

部署完成后,Cloudflare 会给一个 **`https://你的项目名.pages.dev`** 的地址 —— 这就是**别人可以访问你博客的链接**,直接发给面试官/朋友即可。

### 第 4 步: 把地址写进配置

```bash
# 编辑 config.json, 把 domain 改成你的实际地址:
"domain": "https://carey-blog.pages.dev"
npm run build && git add . && git commit -m "update domain" && git push
```

### 之后每次发文章

```bash
npm run new "新文章标题"     # 写文章
# 编辑...
git add . && git commit -m "post: 新文章" && git push
# Cloudflare 自动构建, 约 1 分钟后全网可见
```

> 想用自定义域名(如 `carey.dev`)?Cloudflare Pages 面板 → 自定义域 → 添加域名,按提示配置 DNS 即可(海外注册域名无需备案)。

## 三、功能一览

**内容与阅读**
- 📄 文章列表:置顶 / 封面缩略图 / 摘要 / 阅读时长 / 本地阅读统计
- 🖼 文章封面:`cover:` 字段显示 16:9 大图,不写自动用渐变占位
- 💻 代码高亮(构建期渲染)+ 行号 + 一键复制
- 📑 TOC 滚动高亮、图片 Lightbox(←→ 切换)、阅读进度条
- 🔗 相关阅读(标签相似度)+ 上一篇/下一篇 + 分享栏(复制/微博/X)

**发现与导航**
- 🗂 **分区导航**:前端 / 后端 / 算法 / 工程实践 / 写作(首页双行筛选 + 分类页)
- 🔍 实时全文搜索(`⌘K`,关键词高亮,结果计数)
- 🏷 标签筛选 + 📅 归档 + 🥇 热门文章(本地阅读量 Top3)

**面试展示**
- 🚀 **项目经历页**(`projects.html`):项目卡片(渐变封面/技术栈/亮点/链接),数据在 `projects.json` 里改
- 📇 关于页:真实 GitHub / 邮箱 / 自我介绍,附 Person 结构化数据

**工程与 SEO**
- 🌙 深色模式、RSS、sitemap、robots.txt
- 🔎 JSON-LD(BlogPosting / Person)、Open Graph / Twitter Card、canonical
- 📱 PWA(manifest + 自动生成图标 + Service Worker 离线缓存)

## 四、面试展示配置

### 项目经历页

编辑 `projects.json`,每个项目一条:

```json
{
  "name": "项目名",
  "en": "English Name",
  "year": "2025",
  "desc": "做了什么、解决了什么问题",
  "tech": ["技术栈1", "技术栈2"],
  "highlights": ["亮点1", "亮点2"],
  "links": { "github": "https://github.com/Careylq", "demo": "https://在线预览" },
  "featured": true
}
```

### 关于页 / 个人信息

`config.json` 中 `author`、`avatarText`、`social.github`、`social.email`、`about` 均为可编辑字段。

## 五、目录结构

```
blog/
├── config.json            # 站点配置 (标题/域名/社交链接/关于)
├── projects.json          # 项目经历页数据
├── build.js               # 构建脚本 (SEO/封面/行号/图标/PWA)
├── server.js              # 零依赖开发服务器 (预览 + watch 自动重建)
├── scripts/new-post.js    # 新文章脚手架
├── posts/                 # Markdown 文章 + images/
├── src/                   # style.css / app.js / post.js / favicon.svg
├── test/blog-smoke.cjs    # 冒烟测试
└── dist/                  # 构建输出 → 部署 (git 忽略)
```

## 六、测试

```bash
node test/blog-smoke.cjs   # 列表页渲染/搜索/分类/热门/封面 冒烟测试
```

## 常见问题

- **换了电脑怎么写文章?** 克隆仓库 → `npm install` → `npm run dev`,写完 push 即可。
- **想改样式?** 全部在 `src/style.css`,`npm run dev` 改完自动刷新。
- **手机上看博客?** 网页自适应;想手机写文章,以后可加后台(需服务器)。

# 上线指南 · 从零到公网可访问

> 目标:把本博客部署到 **Cloudflare Pages**,得到 `https://你的项目名.pages.dev` 公网地址。
> 预计耗时 15-20 分钟,全程免费,不需要服务器。

## 当前进度(已完成 ✅)

- [x] 本地 git 仓库已初始化(`main` 分支)
- [x] 全部代码已提交(commit `82c3fbd`,21 个文件)
- [x] `dist/`、`node_modules/` 已正确忽略,不会误传
- [ ] **你来做以下第 1~5 步**

---

## 第 1 步:在 GitHub 上建一个仓库(约 2 分钟)

1. 浏览器打开 **https://github.com/new**(如果没登录先登录,账号是 `Careylq`)
2. 填写:
   - **Repository name**: `carey-blog`
   - **Description**(可选): `Carey 的技术博客 — 纯静态 Markdown 博客`
   - 可见性选 **Public**(公开,这样 Cloudflare 才能读取)
   - **不要**勾选 "Add a README"、"Add .gitignore"、"Add a license"(我们本地已有)
3. 点绿色按钮 **Create repository**

## 第 2 步:把本地代码推上去(约 1 分钟)

在终端里,进入 `blog` 目录执行(**只需要三条命令**):

```bash
cd /Users/echolu/Desktop/create/blog
git remote add origin https://github.com/Careylq/carey-blog.git
git push -u origin main
```

看到 `main -> main` 和 `done` 字样即成功。刷新 GitHub 仓库页面,应能看到全部源码文件。

> 如果 push 时提示输入账号密码:GitHub 已不支持密码,需用 **Personal Access Token**(见文末「常见问题 Q1」)。

## 第 3 步:注册 Cloudflare 并连接 GitHub(约 3 分钟)

1. 打开 **https://dash.cloudflare.com/sign-up** 注册(支持国内手机号或邮箱,免费)
   - 注册后 Cloudflare 会引导你「添加站点」——**跳过/关闭**这个引导,我们不需要托管 DNS
2. 左侧菜单 → **Workers 和 Pages**(或首页搜索框输入 `Pages`)
3. 点 **创建** → 选 **Pages** 选项卡 → 点 **连接到 Git**
4. 授权 GitHub(会跳转到 GitHub 确认授权,点同意即可)
5. 在「选择仓库」列表里选 **carey-blog**

## 第 4 步:配置构建并部署(约 2 分钟)

在「设置构建和部署」页面填写:

| 配置项 | 填写值 |
| ------ | ------ |
| 生产分支 | `main` |
| 构建命令 (Build command) | `npm install && npm run build` |
| 构建输出目录 (Build output directory) | `dist` |

(其余保持默认,不用开框架预设)

点 **保存并部署**(Save and Deploy)。页面会开始构建,第一次大约 1-2 分钟,期间状态是 "In progress"。

## 第 5 步:拿到你的公网地址(约 1 分钟)

1. 构建成功后(状态变绿色 "Active"),点进这次部署
2. 页面顶部会显示形如 **`https://carey-blog.pages.dev`** 的地址 —— **这就是别人可以访问你博客的链接**
3. 打开它,确认页面正常显示,发给朋友/面试官试试 🎉

## 第 6 步(重要):把真实地址写进配置

Cloudflare 分配的具体地址可能和你预想的不同,把它写进博客配置:

```bash
cd /Users/echolu/Desktop/create/blog
# 用编辑器打开 config.json, 把 domain 改成你的实际地址:
#   "domain": "https://carey-blog.pages.dev"
# 然后:
git add config.json && git commit -m "update domain"
git push
```

约 1 分钟后重新访问你的地址,刷新页面即可(domain 影响分享卡片和 RSS/sitemap 里的链接)。

---

## 日常发文章(以后每次都这样)

```bash
cd /Users/echolu/Desktop/create/blog
npm run new "新文章标题"     # 自动生成文章模板
# 用编辑器写文章 (支持代码高亮/图片/TOC)...

npm run dev                # 本地预览,确认效果
git add . && git commit -m "post: 新文章标题" && git push
# Cloudflare 自动重新构建, 约 1 分钟后全网可见
```

## 常见问题排查

**Q1: push 时提示输入用户名密码?**
GitHub 2019 年起不支持密码推送,用 Token:
1. GitHub → 头像 → Settings → Developer settings → Personal access tokens → Tokens (classic) → Generate new token
2. 勾选 `repo` 权限,生成后复制(只显示一次)
3. push 时用户名填 `Careylq`,密码粘贴 Token

**Q2: 构建失败,日志报 Node 版本/语法错误?**
Cloudflare Pages 构建环境默认 Node 18+。若报错,在 Pages 项目 → **设置 → 环境变量** → 添加 `NODE_VERSION = 20`,然后重新部署。

**Q3: 部署成功但打开是 404 / 空白?**
- 确认构建输出目录填的是 `dist`(不是 `blog/dist`)
- 确认生产分支选的是 `main`
- 点击部署详情,查看构建日志是否有 `✅ 构建完成`

**Q4: 想换自定义域名(如 carey.dev)?**
Pages 项目 → **自定义域** → 添加域名 → 按提示在域名服务商处添加 CNAME 记录(海外注册的域名无需备案)。免费域名如 `eu.org`、`js.org` 也可用。

**Q5: 想换电脑/换设备继续写?**
```bash
git clone https://github.com/Careylq/carey-blog.git
cd carey-blog && npm install && npm run dev
```

**Q6: 想改样式/加功能?**
样式在 `src/style.css`,页面逻辑在 `src/app.js`(列表页)和 `src/post.js`(文章页),改完 push 自动生效。项目经历页数据在 `projects.json`。

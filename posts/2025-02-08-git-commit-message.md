---
title: 写好 Git 提交信息,从规范到实践
date: 2025-02-08
updated: 2025-02-20
tags: [Git, 工程实践, 团队协作, 效率]
category: 工程实践
summary: 提交信息是给未来同事(包括未来的自己)看的文档。本文介绍 Conventional Commits 规范与几条实用原则。
featured: true
cover: images/cover-git.svg
---

提交信息是代码库的「变更日志」,也是未来同事(包括三个月后的你自己)读懂改动意图的窗口。这条被低估的工程实践,值得认真对待。

## 为什么要规范提交信息

- **可回溯**:`git log` 就是一部可搜索的编年史
- **可自动化**:配合工具可以自动生成 changelog、按类型触发 CI
- **可定位**:出问题时能快速 `git bisect` 到具体改动

## Conventional Commits 规范

格式: `<type>(<scope>): <subject>`

```text
feat(api): 新增用户登录接口

fix(auth): 修复 token 过期后跳转白屏的问题

docs(readme): 补充本地开发环境搭建步骤

refactor(utils): 抽离日期格式化公共函数
```

常用 type:

| type | 含义 |
| ---- | ---- |
| feat | 新功能 |
| fix | 修复 bug |
| docs | 文档 |
| style | 格式(不影响代码逻辑) |
| refactor | 重构(不新增功能也不修 bug) |
| perf | 性能优化 |
| test | 测试 |
| chore | 构建/工具/依赖等杂项 |

## 三条实用原则

1. **一句话说清楚「为什么」**,而不是「做了什么」:
   - ❌ `fix bug`
   - ✅ `fix: 修复空数组导致图表渲染崩溃的问题`
2. **小步提交**:一个逻辑一个提交,方便回滚和 review。
3. **必要时写正文**:用空行分隔,补充背景和影响范围:

```text
feat(search): 支持按标签过滤文章

博客文章数量增多后,纯标题搜索难以定位内容。
新增标签过滤,与现有搜索框联动,无额外请求。
```

## 配合工具

本地写提交信息,可以先用模板约束自己:

```bash
git config commit.template .gitmessage
```

团队层面再配合 commitlint + husky 做提交前校验:

```json
{
  "extends": ["@commitlint/config-conventional"]
}
```

## 小结

提交信息不是给机器看的,是给人看的。花十秒钟写清楚,能省下未来几小时的排查时间。附上[官方规范文档](https://www.conventionalcommits.org/zh-hans/),建议收藏。

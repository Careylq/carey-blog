---
title: Markdown 语法速览 —— 博客写作指南
date: 2025-01-12
tags: [markdown, 写作, 博客]
category: 写作
summary: 本博客的文章全部用 Markdown 书写,这篇速览覆盖了常用语法,也是你替换示例文章时的参考模板。
featured: true
---

写文章只需要一个 `.md` 文件,放在 `posts/` 目录,运行 `npm run build` 即可发布。下面演示常用语法。

## 标题与段落

Markdown 用 `#` 表示标题,一级到六级。正文段落之间用空行分隔,换行不会产生新段落。

## 文本样式

**粗体**、*斜体*、~~删除线~~、`行内代码`。也可以[插入链接](https://developer.mozilla.org/zh-CN/),外部链接会自动新窗口打开。

> 引用块适合放一句话重点:比如「过早优化是万恶之源」。

## 代码块

代码块支持语法高亮,语言标注在开头的三个反引号后面:

```js
// 斐波那契数列
function fib(n) {
  return n <= 1 ? n : fib(n - 1) + fib(n - 2);
}
console.log(fib(10)); // 55
```

```python
def fib(n: int) -> int:
    return n if n <= 1 else fib(n - 1) + fib(n - 2)

print(fib(10))  # 55
```

```bash
# 构建并本地预览
npm run build
npm run preview
```

## 列表

无序列表:

- 原子化提交
- 频繁的小步提交
- 提交信息写清楚「为什么」

有序列表:

1. 写文章
2. 运行 `npm run build`
3. 推送部署

## 表格

| 语法 | 效果 |
| ---- | ---- |
| `**text**` | **粗体** |
| `*text*` | *斜体* |
| `` `code` `` | `行内代码` |

## 图片

点击图片可以放大查看(支持键盘 ← → 切换):

![示例图片: 一个渐变圆环](images/example.svg)

把图片放到 `posts/images/` 目录,路径按上面的方式引用即可(构建时会一并拷贝到输出目录)。

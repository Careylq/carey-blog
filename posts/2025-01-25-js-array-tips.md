---
title: JavaScript 数组实用技巧 10 则
date: 2025-01-25
tags: [JavaScript, 前端, 技巧, 效率]
category: 前端
summary: 从去重、分组到惰性求值,10 个能立刻用上的数组操作技巧,附可运行示例。
cover: images/cover-js.svg
---

数组是 JavaScript 里最常用的数据结构。这里整理了 10 个实战中高频使用的技巧,每个都可以直接复制进你的项目。

## 1. 去重

```js
const arr = [1, 2, 2, 3, 3, 3];
const unique = [...new Set(arr)];
// [1, 2, 3]
```

## 2. 分组 (groupBy)

按某个字段把数组分成对象:

```js
const people = [
  { name: 'A', age: 20 },
  { name: 'B', age: 30 },
  { name: 'C', age: 20 },
];

const byAge = Object.groupBy(people, p => p.age);
// { 20: [{A},{C}], 30: [{B}] }
```

> `Object.groupBy` 是 ES2024 新增的,现代浏览器已原生支持。

## 3. 扁平化嵌套数组

```js
const nested = [1, [2, [3, [4]]]];
nested.flat(Infinity); // [1, 2, 3, 4]
```

## 4. 求交集 / 差集

```js
const a = [1, 2, 3], b = [2, 3, 4];
const bs = new Set(b);

const intersection = a.filter(x => bs.has(x)); // [2, 3]
const difference   = a.filter(x => !bs.has(x)); // [1]
```

## 5. 统计出现次数

```js
const items = ['a', 'b', 'a', 'c', 'a', 'b'];
const count = items.reduce((acc, x) => {
  acc[x] = (acc[x] || 0) + 1;
  return acc;
}, {});
// { a: 3, b: 2, c: 1 }
```

## 6. 打乱数组 (Fisher-Yates)

```js
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
```

## 7. 按条件拆分

```js
const nums = [1, 2, 3, 4, 5, 6];
const [evens, odds] = nums.reduce(
  ([e, o], x) => (x % 2 === 0 ? [[...e, x], o] : [e, [...o, x]]),
  [[], []]
);
```

## 8. 惰性求值取前 N 项

大数据集上不要先 `filter` 再 `slice`:

```js
function takeFirst(arr, predicate, n) {
  const out = [];
  for (const x of arr) {
    if (predicate(x)) {
      out.push(x);
      if (out.length === n) break;
    }
  }
  return out;
}
```

## 9. 转成 Map 便于查找

```js
const users = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }];
const byId = new Map(users.map(u => [u.id, u]));
byId.get(2); // { id: 2, name: 'B' }
```

## 10. 获取数组最后一个元素

```js
const last = arr.at(-1);      // ES2022 原生
const last2 = arr[arr.length - 1]; // 兼容写法
```

## 小结

把高频操作封装成小工具函数,比每次手写循环更不容易出错。也推荐去看看 [MDN 的数组文档](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Array),常看常新。

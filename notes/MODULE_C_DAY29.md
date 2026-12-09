# 模块 C3 · Day 29：依赖注入（DI）

## 今日安排

- 主线：手写 new 的三宗罪 → 依赖注入是什么 → 构造器注入 → 容器（如 awilix）治什么
- 承接 Day 28：CollectionService 里 `new CollectionRepository()` 的手写 new

---

## Q1：单测之痛

**题目**：Day 28 的 `CollectionService` 现在能跑，你想给它写**单元测试**——不测真数据库，用一个假 Repository（返回固定余额、记录调用了几次）验证"余额不足会抛错"。

看着这句代码回答：

```js
class CollectionService {
  constructor(pool) {
    this.pool = pool;
    this.collectionRepository = new CollectionRepository();  // ← 这一行
  }
```

1. 你的假 Repository **塞得进去吗**？为什么？
2. 根上是什么问题——`new CollectionRepository()` 这句话把什么权力拿走了？

**学员答**：待交。

**学员首答**：①塞不进去✅（new 写死，依赖固定）②"service层不支持依赖"❌（雾词）。
**补**：new 收走的是**创建权/装配权**——"谁使用谁装配"，没收后所有调用方只能接受焊死的真身。
**复答**：✅（创建权被拿走；构造器不 new，由外部传入——构造器注入）。
**落码**：constructor(pool, collectionRepository)；生产装配真身，测试装配 Fake。

**学员首答**："什么原则？"→ 补：**第三宗罪=修改扩散，违反开闭原则**（new 散在 N 个构造器，换实现改 N 处开胸手术；注入后只动装配处一行）。
**复答**：✅（资源重复/依赖内置无法外部传入/违反开闭原则换实现改 N 处）
**DI 三宗罪**：①资源重复 ②换不掉（测试/替换）③修改扩散（违反开闭）。

**学员首答**："痛苦在于每次都需要自己导入依赖再传入"——半对。
**补三层痛**：①导入+传入 ②顺序敏感（须自底向上按依赖图 new，20 类=20 层心智负担）③生命周期没人管（pool 须全局唯一，靠纪律 singleton，手滑即双倍连接池）。
**容器（awilix）**：注册类与依赖 → 自动解析依赖图、按序实例化、singleton 内建。
**学员复答**：✅（自动实例化注入/顺序/生命周期；修词：非"自动导入"）

## Q4：注入改造 + 首个真单测（labs/module-c3/day28/）

**学员改造**：三层构造器注入基本到位，但 service.js 写回 `new repository()`（对实例 new → TypeError；肌肉记忆复发，已纠为接收）。app.js 手工装配（拼写 Repositiory 已纠）。
**教师补件**：service.test.js——node:test + Fakes（假池/假连接/假 Repository，行为由测试控制）。
四个用例全绿（正常扣 10 / 余额不足零扣款 / 重复收藏零扣款 / 用户不存在），88ms 零 DB。
**焊点**：Fake 模式=DI 的回报——测试控制依赖的行为，断言"不该发生的调用零次"（deductCalls===0）。
**状态**：✅ Day 29 完成。

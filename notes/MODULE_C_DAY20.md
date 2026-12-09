# 模块 C · Day 20：nextTick / setImmediate 专项 + 并发 vs 并行

## 今日目标（第一周计划）

- setTimeout vs setImmediate 的精确差异（I/O 回调里谁先谁后；主模块里为什么不确定）
- nextTick 的定位与滥用风险
- 并发 vs 并行的概念账（Day 19 排队定律已铺垫）
- 题组 16 续

## 纪律提醒（Day 19 末登记）

1. 作答前把问题关键词复述进答案第一句（治"答非所问"变体）。
2. 实验先写预测，批准后跑。

---

## 题组 16 问答（续，随答随记）

### Q1：setTimeout vs setImmediate 先后之争

**变体 A（I/O 回调内）**：

```js
import fs from 'node:fs';
fs.readFile(new URL(import.meta.url), () => {
  setTimeout(() => console.log('timeout'), 0);
  setImmediate(() => console.log('immediate'));
});
```

**变体 B（主模块直接写）**：

```js
setTimeout(() => console.log('timeout'), 0);
setImmediate(() => console.log('immediate'));
```

> 两个变体各自输出顺序？为什么？

**学员答**：变体 A 预测 immediate timeout、实际 immediate timeout；变体 B 预测 immediate timeout、实际 immediate timeout。模型："immediate 会先于宏任务执行？"
**批改**：变体 A ✅（铁律：I/O 回调在 poll 阶段 → 同轮 check 跑 immediate → 下轮 timers 跑 timeout）。变体 B ❌——正确答案是**不确定**（Node 不保证），单次运行撞出 immediate 先属运气；错因：启动耗时决定第一轮 timers 阶段时 deadline（+1ms）是否已过。模型纠偏：setImmediate **自己就是宏任务**（check 阶段），没有"先于宏任务"资格。
**补讲**：事件循环阶段顺序 timers → pending callbacks → poll → check → close；回调之间清空 nextTick + 微任务。
**学员预测（11:31，批准后跑）**：A 全 20 次同序；B 混合，猜 50/50。
**实测**：A ×20 全 'immediate timeout'（铁律实锤）；B ×20 为 19 immediate-first + 1 timeout-first——两种顺序出现，Node 不保证证毕。19:1 比例仅说明本机启动快，比例不可依赖，"混合"这个事实才可靠。
**画像点**：学员昨日单次运行恰好落在 19 中，撞对了；若撞上 1/20 则会把相反错误当规律——单次实验不能定义规律。
**状态**：Q1 关闭。

### Q2：为什么递归 nextTick 饿死事件循环，递归 setImmediate 不会？

> 用事件循环的模型回答，不要背结论。关键词：nextTick 清空时机 vs setImmediate 的注册位置。

**学员答**：nextTick 清空时机在微任务之前，如果一直存在 nextTick 则会一直执行，没有办法执行事件循环。setImmediate 的注册位置在事件循环的 check 阶段，执行 check 阶段后，如果当前没有到期的回调，会执行其他阶段。
**批改**：① ✅（nextTick 队列在事件循环前进前必须清空，递归注册 = 永不清完 = 循环停摆）。② ⚠️ 半对——注册位置对，但"没到期就执行其他阶段"含糊：循环每圈固定走完所有阶段不跳过；正解是 **setImmediate 注册到下一轮迭代的 check**，本轮 check → 下轮 check 之间循环完整走一圈（下轮 timers 在 check 前），故每圈之间定时器/I/O 有固定席位；段一 nextTick 队列非空时循环连一圈都走不完。
**状态**：待一句话验收（用"注册到下一轮"重说段二），随后 exp2 实测。

**Q2 验收（12:22）**：setImmediate 注册到下一轮 check 执行，事件循环按阶段执行。✅（抠：阶段名是 check，setImmediate 是 API）。
**exp2 预测（14:04，批准后跑）**：场景一 nextTick 自旋先完 timer 后跑；场景二 timer 先 spin 后（每圈 timers 在 check 前，给 timer 留席位）。
**实测（14:06）**：
- 场景一：spin 500000 次用时 62ms（~124ns/次）；timer 在 62ms 执行——0ms 定时器被 50 万 nextTick 堵在门外，一个席位都没分到。
- 场景二：timer 1ms 执行（第一圈就轮到）；spin 742ms（~1.5µs/次，每次是一整圈迭代）。
**分析**：①机制双双实锤；②性能对照——nextTick 每步便宜（124ns）但贪婪（独占），setImmediate 每步贵 12 倍（一整圈迭代）但礼貌（圈间让路）；③这就是官方文档警告递归 nextTick 的定量原因：省的是自己的时间，欠的是所有人的席位。
**状态**：Q2 关闭。

### Q3：并发 vs 并行

> ① 并发和并行的区别？② Node 主线程+事件循环算哪个？libuv 线程池呢（12 核跑 16 线程 pbkdf2）？③ 你的收藏接口：一个 Node 进程同时处理 1000 个请求，是并发还是并行？

**学员答**：①并发是多个任务交替进行，并行是真正同一时刻执行。②主线程+事件循环属于并发；libuv 属于并行。③收藏接口：并发。
**批改**：① ✅。② ⚠️ 半对——并行不是组件属性而是执行时的物理状态：libuv 池提供并行**能力**，实际并行度 = min(线程数, 核数)（Day 19 排队定律，12 核 16 线程 = 12 并行 + 4 排队退化为并发等待）。③ ✅ + 精度：1000 请求"等"是并发一起等，"执行"是主线程串行交替——Node 高并发秘密 = 把"等"外包给 OS，主线程只付执行成本。
**状态**：Q3 关闭，Day 20 内容收官。

---

## 当天成绩汇总

- Q1 setTimeout vs setImmediate：A 铁律 ✅；B 单次运行撞对被纠（正确=不确定）→ ×20 统计实锤 A 恒定、B 混合（19:1）
- Q2 饿死机制：首答 ① ✅ ② 半对 → 补讲"注册到下一轮" → 验收 ✅；exp2 双场景预测全中（场景一 timer 62ms 被堵全程 / 场景二 timer 1ms 先行，spin 742ms）；对照 nextTick 124ns/步 vs setImmediate 1.5µs/步
- Q3 并发 vs 并行：① ✅ ③ ✅+精度 ② 半对（libuv"属于并行"不严谨 → 并行是执行状态，非组件属性；实际并行度封顶核数）
- 纪律：预测纪律恢复（exp1、exp2 均先交预测批准后跑）；关键词复述进答案第一句执行中
- 评审红线：无新增

## 焊点知识（Day 20 新增）

1. 事件循环五阶段顺序：timers → pending callbacks → poll → **check（setImmediate 的家）** → close callbacks；回调之间清空 nextTick + 微任务
2. **I/O 回调内** setImmediate 先于 setTimeout(0)（铁律：同轮 check 在下轮 timers 前）；**主模块里**两者顺序**不确定**（取决于启动耗时 vs 1ms deadline）
3. 单次实验不能定义规律——变体 B 本机 19:1 比例不可依赖，"混合"这个事实才可靠
4. nextTick 队列非空时事件循环**禁止前进** → 递归 nextTick 饿死一切；setImmediate 注册到**下一轮 check** → 每圈迭代完整走（timers 有固定席位）
5. nextTick 每步 ~124ns（队列排号）vs setImmediate 每步 ~1.5µs（整圈迭代）——省自己时间 vs 还大家公平
6. 并发 = 交替推进（逻辑同时）；并行 = 物理同时（多核）；**并行是执行状态不是组件属性**，实际并行度 = min(线程数, 核数)
7. Node 高并发本质："等"外包 OS（并发一起等），"执行"主线程串行交替

## 表现画像（Day 20）

- 预测方法论曾卡壳："不知道如何计算函数执行时间"→ 纠正为两层预测（先定顺序，再估量级），随后场景二预测 ✅
- 知识点跨天连接仍弱：Day 19 亲手验过 min(线程,核)，Day 20 答"libuv 属于并行"时没调用——**新学的公式没有自动变成答题时的工具**，列为模块 C 重点盯防
- 亮点：预测纪律全程执行；验收句机制表述准确；实验数字一次性跑对

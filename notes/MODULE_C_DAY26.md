# 模块 C · Day 26：排查工具（堆快照实战）+ C2 阶段面试

## 今日安排

- 任务 1：node --inspect / writeHeapSnapshot 实战——亲手抓泄漏的堆快照并在 DevTools 里读它
- 任务 2：C2 阶段面试（Stream / Buffer / 内存，9 题压力版）——里程碑，精神饱满时开考

---

## 任务 1：堆快照实战

> 脚本 labs/module-c/day26/exp1-leak-snapshot.js：EventEmitter 累积泄漏的复刻版，
> 第 3 轮和第 15 轮各写一份堆快照（snap-early / snap-late），DevTools 对比读图。

**学员预测**：
- 预测 1（量级）：heapUsed 涨到 +15MB，listeners 涨到 15。
  - 初答按 8 轮算成 +8MB/8 次，批改纠正轮数（每 2 秒 1 轮共 15 轮），修正后 ✅
- 预测 2（快照形态）：初答"不知道"（诚实盲区不扣分）→ 给标准答案后复答 ✅：
  占比最大的是 15 个 1MB 字符串（junk），holder 是 feed 的 listeners 数组；
  链条 = 全局 feed → listeners → onUpdate 闭包 → junk，快照里应看到 15 条。

**状态**：预测已批准，待运行。

### 运行结果与反转（2026-12-05）

**实测**：listeners 1→15 ✅ 分毫不差；但 heapUsed 全程平（4.4MB）、rss 也平（55MB）。

**深挖（三方证据）**：snap-late 全文无 100+ 连续 x，文件仅 5.4MB——15 个 1MB 字符串不在 V8 托管堆里。
Node 24（V8 sandbox）中 `'x'.repeat(1MB)` 的大字符串 backing store 外置，heapUsed/快照均不可见。
（内部机制细节标注"未完全验证"，不臆造。）

**焊点**：演示/验证内存泄漏时，**载荷必须可被测量**——字符串载荷在此版本会"隐身"；Buffer 载荷必现（external/arrayBuffers）。
修复版脚本：`labs/module-c/day26/exp2-leak-buffer.js`（Buffer.alloc 载荷，监控 external/arrayBuffers/rss）。

### exp2 运行结果（2026-12-05）

**学员预测**：listeners/external/arrayBuffers/rss 全涨，external/arrayBuffers ≈ 15MB ✅ 批准。
**实测**：listeners→15 ✅；arrayBuffers→15MB ✅ 精确；external→17MB（15MB+基线）✅；heapUsed 纹丝不动 ✅（堆里只多了引用指针，Day 23 堆外知识的现场证据）。

### 读图任务（DevTools 实操）

**学员读图结果**：截图完整呈现引用链 global → feed(EventEmitter) → _events → update listeners → 闭包 context → junk(Buffer) → 1MB backing store，54 个 ArrayBuffer 中 15 个 junk（retained 合计 15,873KB）✅。

**补讲（读图技能点）**：
1. 找泄漏看 **Retained Size** 不看 Shallow——泄漏对象 shallow 永远小（几十字节），但独占 backing store 所以 retained 大；
2. **Distance 列** = 到 GC 根的最短引用距离：本例 11（feed 是模块级全局，链短）；生产泄漏常深埋缓存 Map，distance 大；
3. 无关小对象（Node 内部 ArrayBuffer 等）按 retained 排序自然沉底；
4. 闭包抓变量的物理形态：闭包 context 槽位存 junk 引用（Day 24 引用链的实证）。

**状态**：任务 1 完成，遗留观察项（大字符串 backing 外置的确切机制）标注未验证。

---

## 任务 2：C2 阶段面试（Stream / Buffer / 内存，9 题压力版）

**成绩：未通过（缓考）** ✅1 ⚠️3 ❌5（复答补救 3，硬失分 Q8/Q9）

| 题 | 考点 | 结果 | 备注 |
|---|---|---|---|
| Q1 | 手写背压 pause/drain/resume | ❌→复答✅ | close/destroy 与 drain/resume 张冠李戴 |
| Q2 | memoryUsage 四指标 + 堆外怀疑方向 | ✅ | 补丁：arrayBuffers 是 Buffer 精确归属 |
| Q3 | 可达性 + 四种死法 | ⚠️ | 第四条挂错类别（应是流未 destroy/未背压，修法 stream.pipeline） |
| Q4 | rss 不复位陷阱 | ⚠️ | rss 继承 179MB 遗产；对比实验须独立进程 |
| Q5 | hwm 默认值 + objectMode | ❌→复答✅ | R 64KB/W 16KB；from() 默认 objectMode 按对象数 |
| Q6 | Windows 定时器粒度 | ❌→复答✅ | 64Hz ≈ 15.625ms，小延迟向上取整 |
| Q7 | libuv 线程池 | ⚠️ | "CPU 不高"机制答糊：任务阻塞在 I/O 等待不占 CPU |
| Q8 | **#15 锁竞争 vs 池耗尽** | ❌ | 第二次未销：判别=等待位置（库内 Lock / 库外 waiting>0 且 pg 查无此查询）；idle in transaction 是诱因非判别信号 |
| Q9 | 堆快照读图姿势 | ❌ | 模糊词糊机制复现：应 Retained 排序 + Retainers 链 + 载荷可测量 |

**缓考**：12-08 重考 Q5/Q6/Q8/Q9 范围 + #15 第三次复测。
**画像**：惯性弱点"新学公式不进答题工具箱"二次坐实（#15 昨天刚讲今天串位）；"模糊词糊机制"在口令观察题下复现。

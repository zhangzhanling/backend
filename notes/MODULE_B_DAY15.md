# 模块 B · Day 15：连接池（B5 中）

> 日期：2026-12-01 ｜ 阶段：B5 工程化与运维（中）｜ 实际用时：（待填）
> 学习模式：AI 出题 → 凭理解作答 → AI 逐题批改 → 最小实验
> 滚动池抽查：#14 部署/迁移顺序——通过 1 次；#6 RC/RR 写冲突模型——通过 1 次
> 本节回收 Day 12 埋的坑：事务必须 `pool.connect()` 独占连接，不能用 `pool.query()`

---

## 任务 0：滚动池抽查

### 抽查 A（#14 部署/迁移顺序）

> 我的回答（2026-12-01）：加列字段：先迁移再部署代码。删列字段：先部署代码再迁移。

> 批改：✅ 通过（第 1 次）。追问留白：加列后、新代码上线前的窗口期，旧代码凭什么不出错？（答案待本节末尾回填：新列必须可空或有默认值，旧代码不引用它）

### 抽查 B（#6 RC/RR 写冲突模型）

> 我的回答（2026-12-01）：RC 下 B 等待 A，A 成功 B 覆盖；A 回滚 B 按值更新。RR 下 B 不等待 A，更新时发现与 SELECT 时不同则失败。

> 批改：✅ 通过（第 1 次）。RR 表述补齐：PG 是 UPDATE 执行时按快照重判可见性，行在快照后被并发事务改过 → `could not serialize access due to concurrent update`（40001），应用层重试。

---

## 任务 1：题组 14 问答（连接池）

### Q1. 为什么需要连接池？一次请求建一个连接不行吗？

> 我的回答（2026-12-01 首轮）：一次请求建一个连接，每次请求都重新建立连接，数据库频繁建连，性能稳定性受影响。
> 追问（并发上限角度）：大量建连释放连，服务端频繁开启销毁进程。

> 批改记录：⚠️→❌→✅（2026-12-01）。首轮只答对"频繁建连有成本"，且"成本"说得不实——具体三段：TCP 握手 → 认证 → fork backend 进程（每连接几 MB 内存，连接=重资源）。追问跑题（仍在成本角度），直给关键事实后重答通过：**max_connections 硬上限（默认 100），第 101 个连接直接 `FATAL: sorry, too many clients already`——不是慢，是请求失败**。正解 = 池把 N 个应用请求复用到 max 个连接，超出的请求在池内排队，数据库永远只见 ≤ pool.max。
> 追问一层（已答 ✅）：池内排队等连接 = 数据库侧还没有 backend 进程（门都没进）；等锁 = 进程/连接/事务都占着，只是被挡住——等锁占用资源更多，更危险。
> **Q1 闭环 ✅**。

### Q2. 池大小（max）怎么定？结合 M3 收藏接口给个估算过程

> 我的回答（2026-12-01 首轮）：知识盲区。
> 重答（验收）：理论最小值 10，实际配 20-40，考虑请求耗时抖动、慢查询等加 buffer。

> 批改记录：盲区补讲（2026-12-01）。**Little 定律：并发连接数 = 峰值 QPS × 单请求持有连接时长（秒）**。注意分子是"持有连接时长"非接口响应时长。M3 实例：100 QPS × 0.04 s = 4，加 2~4 倍 buffer → 10~20。反向约束：① 连接≈核数 2~4 倍后收益拐点（上下文切换、锁竞争）；② 多实例乘法：3 实例 × 20 = 库见 60；③ 池排队=延迟可控，撞穿 max_connections=请求失败。重答 ✅（200×0.05=10，buffer 到 20~40）。
> 追问一层（已答 ✅）：过量 buffer 代价 = 连接超过核数 2~4 倍后收益拐点，上下文切换/缓存失效致性能下降（术语修正：上下文切换，非进程切换）。
> **Q2 闭环 ✅**。

### Q3. 超时有几层？客户端超时和服务端超时是什么关系？

> 我的回答（2026-12-01 首轮）：客户端超时、服务端超时、数据库超时；服务端在应用侧、数据库在库侧；前面的先生效后面的兜底。
> 重答（验收一）：lock_timeout 先触发；用户看到什么不知道。
> 追问（无超时场景反问）：这个时候 UPDATE 等多久取决于应用层配置的超时吗？
> 重答（验收二）：数据库等到持锁方结束事务；用户看到什么取决于应用超时，应用超时小于等锁时间则用户看到失败但数据库还在执行。

> 批改记录：⚠️→✅（2026-12-01 三轮）。首轮概念乱（"服务端超时在应用侧"——站在 DB 角度应用才是客户端），补讲两侧模型：**应用侧** = connectionTimeoutMillis（池等连接）+ socket/HTTP 超时；**库侧三 GUC** = statement_timeout / lock_timeout / idle_in_transaction_session_timeout。生效规则 = **阈值最小者先触发**，惯例库侧配小（先杀语句释放资源）应用配大（兜底）。原话库新增：**55P03 canceling statement due to lock timeout**。焊死坑：应用超时报错 ≠ 语句没执行——用户 3 秒收到 500，UPDATE 可能 10 秒后持锁方提交时照样执行完（副作用不可预期）；收尾姿势 = 库侧超时 + 幂等/对账（M3 的 ON CONFLICT 即为此设计）。
> **Q3 闭环 ✅**。

### Q4. 事务和连接是什么关系？为什么 `pool.query()` 做不了事务？（Day 12 的坑）

> 我的回答（2026-12-01 首轮）：知识盲区。
> 追问确认：query 每次链接不同连接 = 每次不同进程，对吗？——对。
> 验收一（池耗尽）：如果借光了，后面的请求只能等待吧。
> 验收二（计数器）：总连接数增加，空闲数减少；归还时总连接数减少，空闲数增加。

> 批改记录：盲区补讲（2026-12-01）+ 两轮验收。核心：**pool.query() = 借→执行一条→立刻还**，每次独立取连接（BEGIN 落在 A、INSERT 落到 B 自动提交、COMMIT 落在 D 报"no transaction in progress"——Day 10 实验亲见 WARNING）；**事务是连接的属性，不是应用的属性**。正确姿势 = pool.connect() 借专属 client，语句全打其上，catch 里 ROLLBACK、finally 里 release。计数器纠错：**checkout/release 搬动的是空闲/占用状态，不是连接生死**——优先复用（total 不变、idle -1），池空且未达 max 才新建（total +1）；归还后 total 不变，超 idleTimeoutMillis 才被修剪。Q1 呼应：checkout 必新建、归还必销毁 = 退回无池化。
> **Q4 闭环 ✅**。正确代码模板见 Q8。

### Q5. 什么是连接泄漏？现象是什么？怎么排查（`pg_stat_activity`）？

> 我的回答（2026-12-01 首轮）：发生了未 COMMIT 的事务，导致一直占用连接无法释放，后面的请求只能等待，最终超时。
> 验收（止血函数选择）：需要保证事务，pg_cancel_backend 会不会导致语句执行一半破坏原子性？

> 批改记录：✅（2026-12-01）。诊断对：connect() 后未 release（常见根源 = 错误路径跳过 finally），连接永久借出且带未结束事务，池被掏空，CPU 不高（不是算不过来，是堵在等连接）。排查三板斧（盲区补讲，要求背熟）：① `SELECT state, count(*) FROM pg_stat_activity GROUP BY state`——`idle in transaction` 只涨不落 = 泄漏指纹；② 定位看 pid / xact_age / query / application_name / client_addr；③ 止血 `pg_terminate_backend(pid)`。纠错：cancel **不破坏原子性**（语句级安全回退，等同语句报错），但 idle in transaction 现场**没有正在执行的语句**，cancel 无目标可打——cancel 管"语句跑太久"，terminate 管"连接占着不走"。安全网：`idle_in_transaction_session_timeout`。
> **Q5 闭环 ✅**。

### Q6. `idle in transaction` 是什么状态？为什么危险？

> 我的回答（2026-12-01 首轮）：idle in transaction 是事务执行完但没释放连接，后面的请求无法建立连接，所有接口都可能超时。反问：idle 是什么？空闲连接数吗？
> 重答（验收）：idle 只是一个空闲的连接。idle in transaction 是事务完成语句执行后未释放，行锁仍攥着，别的事务 UPDATE 需等待；RR 下快照不能释放，无法清理死元组，表膨胀；连接一直占池，池满后别的请求无法建立连接。

> 批改记录：⚠️→✅（2026-12-01）。首轮只答了 Q5 的泄漏后果（占连接），核心差异缺失，反问"idle 是什么"（非空闲连接数，是单连接状态 = 会话开着、无事务、无执行）。补讲对比：**idle 只占座位（进程+内存，不占锁不占快照，不挡任何人）；idle in transaction 占座位 + 攥公章 + 锁保险柜**——①行锁不放，别人改同行排队；②快照不放（RR），死元组无法清理，表膨胀 VACUUM 失效；③连接同样占。重答四点全对 ✅。
> **Q6 闭环 ✅**。

### Q7. 池耗尽（pool exhausted）时请求是什么表现？和锁等待像吗？怎么区分？

> 我的回答（2026-12-01 首轮）：我认为不像。查 idle in transaction，看 xact_age 可以知道事务开了多久，可以判断是否是连接池占用。
> 重答（判别现场）：active/Lock=40 + idle in transaction=8 —— 答"池耗尽"。
> 纠正后终答：40 个 active/Lock = 40 个已连库的活人在等锁 → 锁竞争；8 个 idle in transaction 是持锁元凶；补查 `pg_blocking_pids(pid)` 阻塞链锁定。

> 批改记录：⚠️→❌→✅（2026-12-01）。首轮两问各对一半："表象不像"❌——两者表象几乎一样（请求挂起/超时），这才是陷阱，区别在**等待位置**（应用侧池队列 vs 数据库内）；排查方向偏（查 idle in transaction 是答泄漏，不是区分）。补讲判别法：**锁等待 = 库里有活人喊疼（state=active 且 wait_event_type='Lock'），`pg_blocking_pids` 拉阻塞链；池耗尽 = 库外一堆人没挤进来（waitingCount 涨、active 很少），库里坐满闲人（idle/idle in transaction 一堆）**。重答现场判别错（把锁竞争答成池耗尽），纠正后闭环。
> **Q7 闭环 ✅（纠正后）**。

### Q8. 代码题：把收藏接口用 `pool.connect()` 模式重写正确（含错误路径的 release）

> 我的回答（2026-12-02 首交）：labs/module-b/day15-q8.js——骨架对（connect/try/catch ROLLBACK/finally release），但两处缺陷：① SQL 字符串插值（注入敞门）；② ON CONFLICT DO NOTHING 后 UPDATE 无条件执行（重复请求计数翻倍，幂等没闭环）。
> 重交：参数化 $1/$2 + rowCount===1 把关 + now()，✅ 闭环。

> 批改记录：❌→✅（2026-12-02）。首交暴露两个真实问题（送命级：注入；业务级：幂等半吊子——ON CONFLICT 只管住 INSERT，没管住副作用 UPDATE）。标准答案要点：参数化（用户输入永远走 $n 占位+值数组，永不拼接）；幂等 = INSERT 的 `res.rowCount===1` 才执行计数 UPDATE；小项：ON CONFLICT 点名冲突目标 `(collection_id, resource_id)`（不点名 = 表上任何唯一冲突都被吞）；时间戳用 now() 由库出。
> **Q8 闭环 ✅（重交后）**。

---

### 题组 14 成绩汇总

Q1 ⚠️→✅ / Q2 盲区→✅ / Q3 ⚠️→✅（三轮）/ Q4 盲区→✅（两轮验收）/ Q5 ✅→排查补讲 / Q6 ⚠️→✅ / Q7 ❌→✅（纠正后）/ Q8 ❌→✅（重交后）。

首答即对的 0 题；但 8 题全部闭环，且两个 ❌ 都是真问题暴露（锁/池判别、SQL 注入习惯），纠正后立住。

---

## 任务 2：实验（连接池行为实锤 + 事务坑复现）

实验代码：`labs/module-b/day15/`（Node + pg）。现象观察 SQL：`labs/module-b/2026-12-01-connection-pool.sql`。
环境：Docker PG（`docker start pg`）+ Node v24 + pg 驱动；config.js 填库连接。

1. ✅ **实验 1 池化观测**（2026-12-02）：max=2 三任务并发。实测：`total` 懒创建 0→1→2；`waiting` 峰值=1（job3 排队 0.3s~1.1s，拿到连接又跑 1s → 2.1s 才结束，排队代价=延迟）；**`all done` 时 total=2 不掉零**——连接干完躺 idle 等复用，release 搬状态不杀连接（Q4 纠错实锤）。
2. ✅ **实验 2 复现 Day 12 的坑**（2026-12-02）：balance 50→51，**另一会话在 COMMIT 之前就能看到 51**——UPDATE 落在别的连接自动提交，事务根本没包住它。铁证是可见性非回执（`command:"COMMIT"` 只是标签；node-pg 默认吞掉 `there is no transaction in progress` WARNING——**线上日志看起来完全正常，毒药无色无味**）。隐藏受害者：BEGIN 所在连接事务还开着，回池后下一个拿到它的人白捡一个事务。
3. ✅ **实验 3 连接泄漏 → 池耗尽**（2026-12-02）：3 泄漏躺平后 total=3 idle=0；第 4 请求 `timeout exceeded when trying to connect`（客户端池等待超时，connectionTimeoutMillis=3000，非数据库报错）；pgAdmin 指纹：`idle in transaction`=3。**意外教学：首版脚本三泄漏同改 id=2，泄漏#2 撞泄漏#1 行锁无限等——Q3"无锁超时=无限等"自我演示，脚本修复为各改各行（1/2/101）后跑通**。Q7 判别法现场用过：active/Lock 有值+idle in transaction 有值 = 锁竞争，非池耗尽。
4. ✅ **实验 4 idle in transaction 时序**（2026-12-02）：自带轮询 + pgAdmin 双通道观察，`xact_age` 4s→8s→12s→16s 逐轮增长，state 恒定 idle in transaction，query 列停着最后执行的 UPDATE；pgAdmin 与脚本同一 pid=28600（首次粘贴的 49216 为早前试运行残留观察，时序矛盾按纪律查清）。ROLLBACK 后残余=0。`pg_blocking_pids` 返回空=预期（无等待者即无阻塞链）。
5. ✅ **实验 5 三板斧现场走通**：实验 3/4 中完整执行 按 state 分组数连接 → 定位 pid/xact_age/query → pg_terminate_backend 止血链路（SQL 文件含止血语句备查）。

---

## 当天交付物

- [x] 题组 14 记录（本文件）
- [x] 实验代码与现象落盘 `labs/module-b/day15/`（config.js + exp1~4 + day15-q8.js）+ `labs/module-b/2026-12-01-connection-pool.sql`
- [x] 题组 14 同步进 `INTERVIEW_QUESTIONS.md`

## 验收标准

- [x] 说清连接池解决什么问题（连接成本 + 并发上限）。——Q1
- [x] 能给出一个有依据的 max 估算。——Q2
- [x] 客户端/服务端超时分层不混淆。——Q3
- [x] 能解释并演示 pool.query 为什么做不了事务。——Q4 + 实验 2
- [x] 会查 pg_stat_activity 定位泄漏与长事务。——Q5/Q6 + 实验 3/4
- [x] 收藏接口连接管理代码正确（含错误路径 release）。——Q8

### 焊点知识（本节新增）

1. **连接 = 重资源**：TCP 握手 + 认证 + fork backend 进程（几 MB/个）；max_connections 硬上限（默认 100），第 101 个直接 FATAL——池 = 复用 + 排队，数据库只见 ≤ pool.max。
2. **Little 定律**：并发连接数 = 峰值 QPS × 单请求持有连接时长；buffer 2~4 倍，过量反损（连接≈核数 2~4 倍后拐点）。
3. **超时分两侧**：应用侧（connectionTimeoutMillis、socket/HTTP）vs 库侧（statement_timeout、lock_timeout、idle_in_transaction_session_timeout）；最小阈值先触发；**应用超时报错 ≠ 语句没执行**（副作用不可预期，收尾靠库侧超时 + 幂等）。
4. **事务是连接的属性**：pool.query 每次借还独立，拼事务 = 语句散落自动提交 + 孤儿 BEGIN；正确 = pool.connect 独占，catch ROLLBACK、finally release。
5. **泄漏三板斧**：按 state 分组（idle in transaction 只涨不落=指纹）→ 定位 pid/xact_age/query → pg_terminate_backend（cancel 无目标可打）。
6. **idle vs idle in transaction**：前者只占座位，后者占座位+攥公章+锁保险柜（行锁、快照、连接三占）。
7. **锁竞争 vs 池耗尽**：库里有活人喊疼（active+Lock+阻塞链）= 锁竞争；库外排队、库里闲人 = 池耗尽。
8. **SQL 注入红线**：用户输入进 SQL 只能参数化（$n+值数组），永不拼接。

### 表现画像（Day 15）

- 优点：盲区直接说；Q5 首答诊断精准（泄漏现象链一次说全）；实验预测-实测对照纪律保持得好；时序矛盾（pid 不一致）主动复跑查清。
- 惯性问题：Q7 把"锁竞争"现场答成"池耗尽"——刚学的判别法换件马甲就没认出来；Q8 首交字符串插值（**注入是历史习惯，必须连根拔**）；成本类问题答得虚（"性能稳定性受影响"式回答）。
- 新纪律：任何 SQL 拼接先自问"这个值来自用户吗"；判别题先定位"等待发生在库内还是库外"。

### 残余薄弱项（并入总清单）

- **#15 锁竞争 vs 池耗尽判别**（Q7 首答错，已纠正）——新入滚动池，B5 内抽查。
- **#16 超时分层与"应用超时≠语句停止"**（Q3 首轮概念乱，已闭环）——新入滚动池，B5 内抽查。
- SQL 注入红线（Q8 首交暴露）——不进滚动池（代码习惯项），但主项目开发时作为评审红线。
- #3 MVCC 复述（1/2）、#6 RC/RR 写冲突（1/2）、#8 SSI、#11 SAVEPOINT、#12 死锁排查动作、#13 条件原子自增抢券、#14 部署/迁移顺序（1/2）——沿用总清单。

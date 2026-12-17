# 模块 C 覆盖审计与补课清单（2026-12-10）

> 起因：模块 C 无正式计划文档直接开班（流程偏差），事后对照路线图第 3 段
> "Node.js 运行原理与后端工程" + 总纲全局要求做覆盖审计。
> 对比基准：MODULE_D_PLAN.md（D 将覆盖的内容不计入 C 的缺口）。

## 一、已覆盖（13 个教学日 Day 18–31）

事件循环（宏/微任务/顺序题）、nextTick 饥饿 vs setImmediate、并发≠并行、
libuv 线程池（默认 4、UV_THREADPOOL_SIZE、池满签名）、Promise/异步基础、
Stream/pipe/手写背压/pipeline、Buffer/堆外内存、四种泄漏死法/可达性/堆快照排查、
测量陷阱（rss 不复位、Windows 64Hz、async+cb 混用）、优雅关闭（SIGTERM/server.close/
closeIdleConnections/preStop/K8s）、C-S-R 分层、DI（三宗罪/构造器注入/容器）、
异常体系（BizError/机器码/错误中间件）、日志（pino/分级/结构化/reqId/采样）、
单元测试（node:test + Fake 替身）。

## 二、缺口清单（按严重度排序）

| # | 缺口 | 归属判定 | 严重度 | 补救 |
|---|---|---|---|---|
| 1 | **TypeScript**：总纲主线 TS-first，C 全部代码是裸 JS | 总纲级，影响 D/E 项目交付 | 🔴 必补 | 动手日：day28-hand 代码 TS 化（类型标注/接口契约/编译校验） |
| 2 | **cluster/多进程**：如何吃满多核（概念讲过，落地没做） | 路线图第 3 段正常内容 | 🟡 应补 | 小实验：cluster 起 4 worker + 压测对比单进程 |
| 3 | **配置管理**：env 分层、config 集中、秘密不进代码 | 工程结构自然延伸 | 🟡 应补 | 小动手：db.js 配置抽离 + .env 与默认值 |
| 4 | **调试器工具链**：node --inspect/DevTools 断点调试、CPU profile | 排错能力的另一半（快照已会） | 🟢 可补 | 30 分钟实操：--inspect 断点走一遍收藏接口 |

## 三、不算缺口（归属后续模块，勿重复学）

- 测试框架/coverage/集成测试套件 → D5
- 安全攻防（注入/XSS/CSRF/限流）→ D4
- 部署/Docker/CI/CD → 路线图第 7 段
- Redis/消息队列/异步任务 → 第 5 段

## 四、补救安排（2026-12-10 学员决策）

- ~~TypeScript~~ **跳过（学员决策）**：后续模块 D/E 的代码载体届时再议
- **C-补（1 天）**：cluster/多进程实验 + 配置管理 + 调试器实操 + 口试验收

完成后模块 C 正式关账，进模块 D。

### C-补 Q1（cluster 原理）

**学员首答 ❌**："取决于并发度，并发高就能吃满12核；cluster 开子进程、RPC 通信"——撞回 Day 20 自己答过的"并发≠并行"。
**纠正**：单进程 JS 执行只有一个主线程一个事件循环，同一时刻只在一个核上跑；高并发≠高并行；线程池只帮 I/O。
**标准答案**：master 不干活只 fork 管理；worker 各跑事件循环=N 核真并行；端口 master 持有 OS 分发连接；
worker 崩 → master 监听 exit 事件重 fork 复活；发版=先 fork 新再逐个 SIGTERM 旧（零停机，Day 27 的进程级放大）。
**复答**：待交。

### C-补 Q1-Q3：cluster 实验（labs/module-c/gap-cluster/）

Q1 学员首答 ❌"并发高就能吃满12核"——撞回 Day 20 并发≠并行；纠正：单进程主线程同一时刻只在一个核上。
Q2 预测 ✅（1200ms）实测 1265ms ✅；CPU 公式：CPU% = CPU时间 ÷ 墙钟 ÷ 核数（单进程天花板=1/12≈8.3%）。
概念三连问：墙钟 vs CPU 时间；I/O 密集墙钟≈100ms（等待并行不占核，修正教师口误）；请求互不等待，资源不够时等的是资源不是请求。
Q3 踩坑链（教材级）：404旧服务（没验证被测对象）→ fetch keep-alive 折叠连接（660ms，连接钉worker）→ curl版 365ms 只落6 worker → 抓出孤儿 worker（Git Bash kill 不杀进程树，老 worker 占端口接单）→ 清场+taskkill //T + v3 脚本（单进程12独立连接）→ **170ms、12 pid 全不同、12核全亮**。
焊点：①负载均衡粒度是连接不是请求，keep-alive 会粘实例 ②Windows 实验后必须 taskkill //F //T 清树 ③压测客户端自身开销会盖住服务端真相（curl spawn ~180ms/请求）。

### C-补 Q4：配置管理（day28-hand/config.js）

三轮返工：①初版无默认值无校验、env 文件未被加载且命名错误（env.delelopment 拼写/无点前缀）、USER 等裸名会被系统环境劫持 ②二版密码留了默认值（秘密仍进代码=目标全失）、无 throw ③终版：
- required 数组 + 模块加载即 throw（fail-fast：装配期暴露 vs 运行期炸用户请求）
- 命名 DB_USER/DB_PASSWORD/DB_NAME 前缀防系统变量劫持
- 两场景实测：带密码 201 ✅；env -u DB_PASSWORD 启动瞬间抛自定义文案、退出码 1、零 SQL ✅
遗留：.env.* 文件尚未接 dotenv 加载器（Node 不自动读），本地靠默认值、生产靠部署环境变量——可接受，dotenv 留作 D 模块可选件。
**状态**：✅ 完成。

### C-补 Q5：调试器实操（node --inspect + DevTools）

流程：day28-hand `node --inspect app.js` → chrome://inspect 发现进程 → Sources 断点 service.js 余额判断行 → curl 收藏请求卡住 → 单步/观察。
三问验收：
- Q1 断点处 row 内容 ✅（row.balance=150，扣前余额）
- Q2 确认 deduct 被调用 首答 ❌ → 补三法（deduct 内下断点/F11 进入/放行后查库余额 150→140）→ 学员实操复答 ✅（截图：执行流停在 repository.js:10，Scope 见 amount=10、user_id=1）
- Q3 Call Stack 从下往上 ✅：HTTPINCOMINGMESSAGE → bound-anonymous-fn（Express 内部）→ (anonymous) app.js:19 路由中间件 → createCollection controller.js:8 → processTicksAndRejections ×4（async/await 微任务跳帧，同步栈每遇 await 即断，微任务恢复时重新入栈——异步与同步调用栈的本质区别）→ createCollection service.js:26 → deduct repository.js:10。
附加观察：deduct 帧内看 service 层局部变量显示 `<value unavailable>`——局部作用域属于各自栈帧，需切帧查看。
**状态**：✅ 完成。

## 五、模块 C 关账（2026-12-10）

四个缺口处置：cluster ✅ / 配置管理 ✅ / 调试器实操 ✅ / TypeScript 跳过（学员决策）。
模块 C（13 教学日 + C-补 1 天）正式关账。战绩：C1 事件循环通过（带条件）→ C2 流/内存缓考 4/4 全过（#15 销项、17 项薄弱点清零）→ C3 工程结构缓考通过 → 缓考纪律验证有效（脱稿默写机制）。
下一模块：**模块 D（MODULE_D_PLAN.md）**，Day 32 = 基线确认 + 题组 1「资源建模与 HTTP 语义」。

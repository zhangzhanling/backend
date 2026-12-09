# 模块 C · Day 27：优雅关闭（Graceful Shutdown）

## 今日安排

- 主线：进程怎么死才不死得难看——信号、流量排空、资源清理、兜底强退
- 收尾：模块 C 总结 + 缓考准备（12-08：Q5/Q6/Q8/Q9 + #15 第三次复测）

---

## Q1：为什么必须优雅关闭 + 标准步骤

**学员答**：知识盲区（诚实标注，不扣分）。

**标准答案**：
- `kill -9`（SIGKILL）：OS 直接强杀，进程**没有任何机会执行清理代码**。后果：正在处理的请求拦腰截断（客户端收到连接重置）；数据库事务开着不提交/不回滚——**idle in transaction 的制造机**（Day 15 的坑在进程层重演）；子进程变孤儿；临时文件残留。
- 优雅关闭标准步骤（顺序）：
  1. 收到 **SIGTERM**（发布系统发的，可捕获）/ SIGINT（Ctrl+C）
  2. **停收新流量**：`server.close()`——停止接受新连接，等存量请求排空
  3. **清理资源**：关连接池（pool.end()）、清定时器、事务 commit/rollback、关流
  4. **兜底**：setTimeout 到点还没排完 → 强退（`process.exit(1)`），不能优雅变卡死

**状态**：复答 ✅（小口误已纠：server.close 由处理器调用，其回调在存量排空后触发；兜底定时器 .unref() 防其阻止退出）。

**最小骨架**：
```js
process.on('SIGTERM', () => {
  server.close(async () => {   // close=只关新连接等存量，回调在排空后触发
    await pool.end();          // 清资源
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();  // 兜底，unref 防阻止退出
});
```
（学员曾把 SIGTERM 误写成 SIGETRM——信号名写错=监听不存在的信号，永不触发。）

## Q2：keep-alive 空闲连接阻止 close 回调

**学员答**：知识盲区。

**标准答案**：
- Node 的 `server.close()` 语义是"等**所有连接**断开"——而 keep-alive 连接在 HTTP/1.1 里默认**不断开**（留着复用）。请求早处理完了，但 TCP 连接还挂着，Node 就认为"还有存量"，回调不触发，进程退不掉。
- 解法（Node 18.2+）：`server.closeIdleConnections()`——主动踢掉**空闲的** keep-alive 连接；标准组合：
  ```js
  process.on('SIGTERM', () => {
    server.close(...);              // 停新流量、等活跃请求
    server.closeIdleConnections();  // 踢空闲 keep-alive，让 close 回调能到
  });
  ```
- Node 18 之前的土办法：自己 `server.on('connection', s => sockets.add(s))` 登记所有 socket，关闭时逐个 `socket.destroy()`。

**状态**：复答 ✅（机制复述准确：close 等的是连接断开、keep-alive 请求完连接不断；closeIdleConnections 踢空闲连接）。

## Q3：兜底强退时数据库里开着的事务会怎样

**学员首答**：①"那个事务还会执行剩余的任务"❌（本能猜测——语句执行依赖连接存活，连接没了执行载体就没了）②"不知道"。

**标准答案**：连接断开 → PG 检测到对端消失 → 终止该会话后端进程 → 未提交事务**自动回滚**。
应用崩溃 / kill -9 / 断网 / 优雅关闭兜底超时——**只要客户端消失，行为完全一致**：原子性最后的防线在库侧不在应用侧。
短暂后果：事务攥着的锁到清理完才释放，期间别的会话还在等锁。

**学员复答**：✅（连接断了事务自动回滚；已提交的不受影响，因为已 COMMIT、事务已结束、具备持久性）

**状态**：✅ 通过。

## Q4：摘流与 SIGTERM 的时间差（K8s 滚动发版 502）

**学员答**：知识盲区。

**标准答案**：
- 根因：K8s 把"发 SIGTERM"和"从 Endpoints 摘除 Pod"同时发出。进程毫秒级开始关，而摘流要经 kube-proxy/负载均衡传播，慢几百毫秒到几秒——**时间差内新请求照进，进程已在关** → 502/连接重置。
- 解法：**preStop 钩子**——K8s 先执行 preStop，执行完才发 SIGTERM：
  ```yaml
  lifecycle:
    preStop:
      exec:
        command: ["sleep", "5"]   # 摘流传播窗口期，Pod 照常服务
  ```
  sleep 5~10 秒 = 给摘流传播留时间，期间进程还活着、新请求正常处理。
- 组合记忆：**preStop 挡新流量（对外），优雅关闭排存量（对内）**，两层缺一不可。

**状态**：待学员复答。

**学员追问**：K8s 是什么/为什么它发 SIGTERM/Endpoints 摘除是什么——补容器最小图景
（镜像→Pod→Deployment；kubelet 杀进程流程=通知摘流→SIGTERM→30s 宽限→SIGKILL；
Service=统一入口 IP + Endpoints=后端名单；摘流=名单划掉+传播延迟）。
**学员复答**：✅（时间差因果、preStop=推迟 SIGTERM 让流量先断，均正确）

**状态**：✅ 通过。

---

## 模块 C 总结（事件循环 / 异步 / 流 / 内存 / 优雅关闭）

**主线**：从"JS 怎么跑"到"进程怎么死"——
Day 18-22：事件循环（宏/微任务、nextTick 饥饿、并发≠并行、libuv 线程池）
Day 23-26：Stream/背压/Buffer/泄漏排查（含 C1、C2 两次面试）
Day 27：优雅关闭（SIGTERM→server.close→closeIdleConnections→清资源→兜底；preStop 挡新流量）

**遗留**：
- C2 缓考（12-08）：hwm 三件套、Windows 定时器粒度、#15 第三次复测、读图三姿势
- 观察项：Node 24 大字符串 backing 外置的确切机制（未验证，不臆造）

## 缓考复习卡（2026-12-07 提交）

1. hwm 三件套：读 64KB / 写 16KB / from() 默认 objectMode 按对象个数 16。✅
2. Windows 定时器 64Hz ≈ 15.6ms 一个节拍，小延迟**向上取整到下一节拍**（已纠："重置为"→"向上取整"）。✅
3. #15 判别：库内 wait_event_type='Lock' 多 = 锁竞争；库外池 waiting>0 且 pg 查无此查询 = 池耗尽。✅
4. 读图三姿势：⚠️ 初交漏第三条，补"载荷可测量"后 ✅。

## #15 每周抽查（2026-12-07）

场景题：20 Lock / 8 idle in transaction / 7 active。
**学员答**：锁竞争；idle in transaction 是诱因（事务未结束占着连接）。✅ 判别+角色双对。

## C2 缓考（2026-12-07 提前开考）：4/4 全部通过 ✅

1. hwm 实战：objectMode/对象个数/背压失效/正确写法全对 ✅
2. 定时器预测：15.6ms、16s 量级、64Hz 取整机制全对 ✅
3. #15 双向判别 ✅（甲锁等待/乙池耗尽；补：乙需诱因侧+配置侧双查）
4. 读图实操 ✅（Retained/Retainers/字符串堆外隐身；补：完整表述=快照+heapUsed 双双不可见）

**#15 正式销项，17 项薄弱项全部清零。C2 阶段通过。**

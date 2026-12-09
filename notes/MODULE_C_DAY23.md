# 模块 C · Day 23：Stream、Buffer 与背压（C2 数据流与性能 · 上）

## C2 阶段地图

- **Day 23**：Stream 模型 / Buffer / pipe / 背压（大文件正确姿势）
- **Day 24**：内存结构与泄漏（堆外内存、常见泄漏模式、排查工具）
- **Day 25**：C2 实验日 + 阶段收口

## 纪律（C1 面试裁决带条件）

- 每题强制口令："我用××模型/公式"——名字说不出口题不算过
- 参数名不猜（dns.connect 红线第 2 次记录在案）
- 预测先交、批准后跑

---

## 题组 17 问答（随答随记）

### Q1：2GB 文件的两种发法

> 导出接口：把 2GB 日志文件通过 HTTP 响应发给客户端。
>
> 写法 A：`const data = fs.readFileSync('/var/log/big.log'); res.end(data);`
> 写法 B：`const stream = fs.createReadStream('/var/log/big.log'); stream.pipe(res);`
>
> ① 写法 A 有什么问题？（不止一个）② 写法 B 内部发生了什么？

**学员答（16:58）**：① 同步读文件阻塞主进程；文件内容直接进 Node 内存，可能内存暴涨。② 内部有一条管道，内容流式输出，避免内存持续增大。数据从输入到输出，输出等输入。
**批改**：① ✅ 两大问题找全。补讲第三点：TTFB——readFileSync 全读完才响应，客户端首字节等几十秒；并发导出 N 份整文件同时压堆 → OOM。② ⚠️ 半对——方向对，机制薄：缺 ①分块（chunk 默认 64KB）②背压（write 返 false → pipe 自动 pause readStream → drain 后 resume）。pipe 是主动调节不是被动水管。
**焊点**：流式 = 边读边发 + 快了就停；内存占用从"文件大小"降为"在途窗口大小"。
**纪律**：C2 首题未报模型名，提醒一次。

### Q2：背压的手写版

> 不用 pipe，手写转发：`readStream.on('data', chunk => { const ok = res.write(chunk); /* ok 是什么？下一步干什么？*/ })`。
> ① `res.write(chunk)` 返回的布尔值表示什么？② 返回 `false` 时正确的处理动作是什么？③ 不做这个处理会发生什么？

**学员答（17:03）**：① ok 是从接收端接到的信号。② return false？③ 不知道。并问口令含义。
**批改**：① ⚠️ 半对（方向沾边，未说清：write 返回值 = res 内部发送缓冲是否超过 highWaterMark（默认 16KB），false = 下游消费不动须减速）。② ❌ "return false" 为动作瞎猜（与猜参数名同罪，回调 return 无接收者）。③ ❌ 盲区：不背压 → readable 全速推 data → chunk 全堆进 res 缓冲队列只涨不消 → 2GB 积压内存 = 写法 B 退化成写法 A，OOM。
**补讲**：手写背压两步：`if (!ok) readStream.pause()` + `res.on('drain', () => readStream.resume())`；pipe = 替你踩这两脚刹车。
**口令说明**：开口先报机制名再套内容（治"模型在手边不拿出来"）。
**重答（17:12）**：② ok===false = 接收端任务累积，pause；接收端恢复后继续读。③ 不做 = 退化为写法 A，文件全积压内存 → OOM。
**批改 ✅ Q2 关闭**。事件名写成 'stain' 但自标"忘了怎么写"——诚实不知道不触红线；正解 `res.on('drain', () => readStream.resume())`。

### Q3：手写版 vs pipe，还漏了什么？

> 顺利流之外的两个场景：① readStream 中途读盘出错（error 事件）；② 客户端中途断开连接。手写版各自会发生什么？pipe 替你做了什么？

**学员答（17:18）**：知识盲区。
**批改**：诚实盲区（非红线）。补讲：① 源出错 → 手写版无 error 监听 → 未捕获异常崩进程 / res 泄漏；② 客户端断开 → readStream 不知 res 已死，读到文件尾才停，磁盘 I/O 与内存喂给死连接；③ 裸 pipe 只做背压，不管错误转发与清理；`stream.pipeline(r, w, cb)` 补齐：错误转发+全部销毁、一端关闭另一端销毁、完成回调。
**焊点**：流必须死得干净——出错或对方消失时双方都要 destroy，漏一个就是资源泄漏。
**验收答（17:25）**：① 监听 readStream error → res.destroy；② 监听客户端关闭 → readStream.destroy；③ 不知道。
**批改 ✅**：前两件（两种死法的互相销毁）全对；缺第三件 = **完成回调**（正常走完时 pipeline 用回调通知收尾：日志/字节统计/关响应）。Q3 关闭。

---

## 当天成绩汇总

- Q1 大文件两种发法：① 阻塞+内存暴涨找全 ✅（补 TTFB）；② ⚠️ 半对 → 补讲分块 + 背压 → 焊点"流式 = 边读边发 + 快了就停"
- Q2 背压手写版：首答 ① 半对 ② 动作瞎猜 ③ 盲区 → 补讲（write 返回值 = highWaterMark 信号；pause/drain/resume；不背压 = 退化为写法 A）→ 重答 ✅
- Q3 流的生死观：盲区 → 补讲（error 无监听 = 崩；客户端断开 readStream 喂死连接；裸 pipe 只背压；pipeline 补齐错误转发 + 双方销毁 + 完成回调）→ 验收 2/3 + 补第三件 ✅
- 纪律：C2 口令首题漏报（提醒一次）；'stain' 事件名遗忘但自标"忘了"（诚实，不触红线）
- 评审红线：无新增

## 焊点知识（Day 23 新增）

1. 流式 = 边读边发 + 快了就停；内存占用从"文件大小"降为"在途窗口大小"
2. `res.write()` 返回 false = 内部缓冲超 highWaterMark（默认 16KB），下游消费不动须减速
3. 手写背压两步：`if (!ok) readStream.pause()` + `res.on('drain', () => readStream.resume())`；pipe 替你踩这两脚刹车
4. **流必须死得干净**：error 无监听 = 进程崩；客户端断开不 destroy = 磁盘 I/O 喂死连接；漏一个就是资源泄漏
5. `stream.pipeline(r, w, cb)`：背压 + 错误转发销毁所有流 + 一端关闭另一端销毁 + 完成回调——生产代码用 pipeline，不用裸 pipe
6. Buffer = 字节数组（0–255 数字序列，Uint8Array 子类）；chunk 是流的切块单位，Buffer 是字节容器；字符串是字节按编码解读的视图（`Buffer.from('hello')` → `<68 65 6c 6c 6f>`）
7. **Buffer 存 V8 堆外**（backing store 由 C++ 管理）：大块高频字节进堆 → GC 扫描变重、停顿变长、受堆上限约束
8. 排查信号：`heapUsed` 平稳 + `rss` 暴涨 = 堆外（Buffer/流）泄漏；memoryUsage 四指标 rss / heapTotal / heapUsed / external

## 表现画像（Day 23）

- 首题未报口令（提醒后未再犯）；"return false" 动作瞎猜一次（未 confidently 坚持，改过）
- 盲区直说两次（stain、Q3），均诚实标注，好习惯保持
- 全天学习 10:05–17:25，疲劳阈值触达，主动收工保质量

### Q4：Buffer 是什么？

> ① 类型本质 ② 为什么流传输用 Buffer 不用 string ③ 堆内还是堆外？

**学员答（17:32）**：Buffer 装的是一块一块的数据。文件/网络用 Buffer 因为二进制、不用解析转换、传输效率高。理解 Buffer 存在 V8 堆里。
**批改**：① ⚠️ 模糊（chunk 是流的切块单位，Buffer 是字节容器；类型本质 = 字节数组，Uint8Array 子类，元素 0–255）。② ✅ 大半（补深：I/O 本体是字节流；按块解码有乱码风险——多字节 UTF-8 横跨 chunk；解码有成本）。③ ❌——**Buffer 存 V8 堆外**（backing store 由 C++ 手动管理）：堆为大量小对象设计，大块高频字节数据进堆 → GC 扫描变重、停顿变长、受堆上限约束。
**焊点**：堆外 = GC 盲区；排查信号 = `heapUsed` 平稳但 `rss` 暴涨 → 查 Buffer/流（memoryUsage 四指标：rss / heapTotal / heapUsed / external）。
**验收答（17:44）**：① Buffer 本质是承接 chunk 的容器。② 存堆外——GC 管堆内小对象，Buffer 存大文件数据流，进堆会拉长 GC 扫描 → 主进程卡顿。
**批改**：② ✅（机制对；排查信号漏答，已重申：heapUsed 稳 + rss 涨 = 堆外泄漏）。① 第三次未达类型层 → 直接交付：Buffer = 字节数组（0–255 数字序列，Uint8Array 子类）；`Buffer.from('hello')` → `<68 65 6c 6c 6f>`（UTF-8 编码）；字符串是字节按编码解读的视图。微验证：`node -e "console.log(Buffer.from([0x68,0x65,0x6c,0x6c,0x6f]).toString())"` → hello。
**状态**：微验证输出 `hello` ✅，Q4 关闭，Day 23 正式收官。

## 遗留（并入 Day 24）

- 背压实测实验（手写版 vs pipeline 内存曲线）
- 内存与泄漏课：memoryUsage 四指标实战、泄漏四种经典死法、排查工具
- C2 面试（Day 25 计划）

## Day 24 预习题（今晚抢答，18:16）

> 服务跑三天 rss 200MB→2GB，heapUsed 稳定 80MB。定性 + 排查动作？

**学员答**：堆外内存在涨，怀疑 Buffer——读取端出问题或客户端意外关闭。
**批改**：定性 ✅ 满分；嫌疑方向准（呼应 Q3 流的生死观）。动作 ⚠️ 半对（给了嫌疑名单缺动作链）→ 补三步：① 采样 memoryUsage 看 external 是否同步涨（实锤/转移嫌疑）② 代码清单审查（流是否 pipeline/destroy、close 监听、全局数组累积 Buffer）③ rss 告警 + 滚动重启止血。
**状态**：Day 24 从"四种经典死法"直接进。

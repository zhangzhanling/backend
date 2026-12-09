# 模块 C · Day 25：背压实测 + 排查工具 + C2 阶段面试

## 今日安排

- 实验：无背压 vs pipeline 内存曲线（先预测批准后跑）
- 排查工具：heap snapshot / --inspect
- C2 阶段面试：Stream / Buffer / 内存整周验收（压力版）

---

## 任务 1：背压实测

> 脚本 labs/module-c/day25/exp1-backpressure.js：8000 块 × 64KB（逻辑总量 512MB）过慢速接收端（2ms/块）。
> 场景一无背压（裸 write），场景二 pipeline。每 200ms 打 rss 和接收端缓冲。

**学员预测（20:58）**：场景一 rss 峰值 512MB ✅；场景二"16KB"⚠️ 量级对、概念错位（16KB 是缓冲窗口非 rss，rss=Node 基线 20–40MB + 窗口 → 几十 MB 级，待实测验证）；总耗时双 16s ✅（消耗总量相同）。
**批准运行。首轮挂起（21:27）**：缓冲降至 0 但 finish 永不触发——手写版无人调 sink.end()（end 的触发条件=end() 被调且队列排空）。Day 23 Q3 现场版：手写版漏收尾职责，pipeline 自动做。已修（补 source.on('end', () => sink.end())）。
**二轮异常（21:32/21:43）**：async write + cb 混用（Node 流二选一规则）+ 自定义 read() 推流边缘行为——脚本重写为 async generator + Readable.from（现代标准写法，背压由 pull 语义天然保证），两场景加已消费计数器。
**三轮跑通（22:01）**：两场景各 124.7s（≈15.6ms/块）——意外收获：**Windows 定时器粒度 64Hz，setTimeout(2) 实抬 ~15.6ms**，性能测试经典坑；两场景同速放慢，对比不受影响。数据量降为 2000 块（128MB，每场景 ~31s），脚本自记峰值 rss/缓冲。
**教学点**：流方法 return Promise 与调 cb 二选一，混用是著名暗坑。
**状态**：重跑（预测不变，峰值预期 128MB 级 vs 几十 MB 级）。
**四轮结果（22:06）**：场景一 缓冲峰值 125MB（=2000 块全堆积，无背压实锤）✅、rss 177MB；场景二 缓冲峰值"0"、rss 170MB——两测量陷阱：① rss 不复位（场景一释放的内存 malloc 不还 OS，污染场景二基线 → 对比实验必须独立进程）② "0" 是 64KB 舍入成 0MB。脚本已拆独立进程（runner 拉起），缓冲改 KB 显示，Readable.from 显式字节模式。
**状态**：等 runner 输出（node labs/module-c/day25/exp1-runner.js，约 65s）。

**五轮实测（22:13，独立进程）**：
- raw：峰值 rss 179MB，峰值缓冲 127,936KB（=125MB，2000 块全部堆积），31,191ms
- pipeline：峰值 rss 64MB，峰值缓冲 64KB（恰好 1 块在途），31,119ms
**验证**：① 预测全中（128MB 级 vs 几十 MB 级；总耗时相等）；② 缓冲 64KB = 窗口恰好一块（hwm 16KB → write 返 false → pause）；③ 31.2s ÷ 2000 = 15.6ms/块，Windows 定时器粒度再证；④ 焊点"内存占用从文件大小降为在途窗口大小"定量成立：raw 随数据量线性增长（2GB/2TB 必 OOM），pipeline 恒定 ~64MB。
**状态**：实验关闭。排查工具 + C2 面试移至 Day 26（面试为里程碑，拒疲劳失真）。

## 任务 2：排查工具（待进行）

## C2 面试（待进行）

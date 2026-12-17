// 实验：cluster 多进程版——同样的 100ms CPU 循环
// 对比 exp1-single：总耗时和 CPU 占比应发生什么变化？
import cluster from 'node:cluster';
import os from 'node:os';
import express from 'express';

// Windows 默认调度 ≠ 轮转：内核把连接分给"正在等的"worker，分布不均（实测 12 连接落 6 worker）
// SCHED_RR = master 逐个轮转分发，连接级均匀
cluster.schedulingPolicy = cluster.SCHED_RR;

if (cluster.isPrimary) {
  const n = os.cpus().length;              // worker 数 = 核数（本机 12）
  console.log(`master 启动，fork ${n} 个 worker`);
  for (let i = 0; i < n; i++) cluster.fork();

  // 容错：worker 崩了自动补一个新的
  cluster.on('exit', (worker) => {
    console.log(`worker ${worker.process.pid} 退出，补一个新的`);
    cluster.fork();
  });
} else {
  const app = express();
  app.get('/compute', (req, res) => {
    const end = Date.now() + 100;          // 同样的 100ms CPU 循环
    while (Date.now() < end) { /* 忙等 */ }
    res.json({ ok: true, pid: process.pid });  // 带上 pid，看请求落在哪个 worker
  });
  app.listen(3000, () => {
    console.log(`worker ${process.pid} 就绪`);
  });
}

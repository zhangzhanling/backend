// 实验：单进程 CPU 密集上限
// 预测（已交）：12 并发 × 100ms CPU 循环 → 总耗时 ~1200ms、CPU ~8%（1/12 核）
// 跑法：node exp1-single.js & 然后另开终端并发打 12 个请求
import express from 'express';

const app = express();

app.get('/compute', (req, res) => {
  const end = Date.now() + 100;          // 100ms 纯 CPU 循环
  while (Date.now() < end) { /* 忙等 */ }
  res.json({ ok: true });
});

app.listen(3000, () => {
  console.log('单进程服务已起：http://localhost:3000/compute');
});

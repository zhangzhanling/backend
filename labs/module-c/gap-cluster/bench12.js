// 12 并发压测 v2：每个请求一条独立 TCP 连接（各自独立 curl 进程）
// 原因：fetch 的 keep-alive 会把多个请求复用在同一条连接上，
//       而一条连接会被内核钉在同一个 worker 上 → 请求折叠、并行度缩水。
import { spawn } from 'node:child_process';

const t0 = Date.now();
const jobs = Array.from({ length: 12 }, (_, i) =>
  new Promise((resolve) => {
    setTimeout(() => {                      // 错峰 15ms：连接陆续到达，worker 轮流接
      const p = spawn('curl', ['-s', 'http://localhost:3000/compute']);
      let out = '';
      p.stdout.on('data', (d) => (out += d));
      p.on('close', () => {
        console.log(`请求 ${i + 1} 完成于 ${Date.now() - t0}ms  ${out}`);
        resolve();
      });
    }, i * 15);
  })
);
await Promise.all(jobs);
console.log(`\n全部完成，总耗时 ${Date.now() - t0}ms`);

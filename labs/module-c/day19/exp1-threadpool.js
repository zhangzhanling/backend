// 实验：亲手把 libuv 线程池打满
// 运行两次对比（纪律：先预测两次运行各自的输出形态，再跑）：
//   node labs/module-c/day19/exp1-threadpool.js
//   UV_THREADPOOL_SIZE=16 node labs/module-c/day19/exp1-threadpool.js
//   （Git Bash 两条都能跑；PowerShell 是 $env:UV_THREADPOOL_SIZE=16）
//
// 预测 1：默认 4 线程时，16 个任务的"耗时"数字会呈现什么形态？
// 预测 2：16 线程时呢？总耗时各约多少？

import crypto from 'node:crypto';

const CONCURRENCY = 16;
const COST = 100000; // pbkdf2 迭代次数，控制在单次约 80–150ms

console.log(`UV_THREADPOOL_SIZE = ${process.env.UV_THREADPOOL_SIZE ?? '(默认 4)'}`);
console.log(`并发 ${CONCURRENCY} 个 pbkdf2 任务，各自计时：\n`);

const jobs = Array.from({ length: CONCURRENCY }, (_, i) =>
  new Promise(resolve => {
    const t0 = Date.now();
    crypto.pbkdf2('password', 'salt', COST, 32, 'sha256', () => {
      console.log(`任务 #${String(i).padStart(2)}  完成，耗时 ${Date.now() - t0}ms`);
      resolve();
    });
  })
);

const start = Date.now();
await Promise.all(jobs);
console.log(`\n全部完成，总耗时 ${Date.now() - start}ms`);

// 12 并发压测 v3：单进程内 12 条独立 TCP 连接（无 curl 进程开销）
import http from 'node:http';

const t0 = Date.now();
const jobs = Array.from({ length: 12 }, (_, i) =>
  new Promise((resolve) => {
    // 每个请求一个全新 Agent = 强制独立连接
    http.get('http://localhost:3000/compute', { agent: new http.Agent() }, (res) => {
      let out = '';
      res.on('data', (d) => (out += d));
      res.on('end', () => {
        console.log(`请求 ${i + 1} 完成于 ${Date.now() - t0}ms  ${out}`);
        resolve();
      });
    });
  })
);
await Promise.all(jobs);
console.log(`\n全部完成，总耗时 ${Date.now() - t0}ms`);

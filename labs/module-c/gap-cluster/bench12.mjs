// 12 并发请求计时器：node bench12.mjs
const t0 = Date.now();
const jobs = Array.from({ length: 12 }, (_, i) =>
  fetch('http://localhost:3000/compute')
    .then(() => console.log(`请求 ${i + 1} 完成于 ${Date.now() - t0}ms`))
);
await Promise.all(jobs);
console.log(`\n全部完成，总耗时 ${Date.now() - t0}ms`);

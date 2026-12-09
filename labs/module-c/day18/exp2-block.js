// 实验 2：单线程阻塞实测
// 运行：node labs/module-c/day18/exp2-block.js
// 纪律：先预测，再运行。
//   预测 1：/block 忙等 3 秒期间，并发 5 个 /fast 请求，各自耗时多少？
//   预测 2：把 /block 改成"分块让出版"后，/fast 耗时变成多少？改完运行验证。

import http from 'node:http';

const server = http.createServer(async (req, res) => {

  if (req.url === '/block') {
    // 同步忙等 3 秒——主线程被占死，事件循环冻结
    let prev = Date.now()
    while (Date.now() - prev < 3000) { 
      const innerTime = Date.now()
      while (Date.now() - innerTime < 50) { 

      } 
      await new Promise((r) => setImmediate(r))
    }   
    res.end('block end\n')
  } else {
    res.end('fast\n');
  }
});

server.listen(4718, async () => {
  console.log('server on :4718');

  // 1. 先发起阻塞请求（故意不 await）
  const blockStart = Date.now();
  const blockReq = fetch('http://localhost:4718/block')
    .then(r => r.text())
    .then(t => console.log(`[block] ${t.trim()}  总耗时 ${Date.now() - blockStart}ms`));

  // 2. 200ms 后并发 5 个 fast 请求，各自计时
  await new Promise(r => setTimeout(r, 200));
  console.log('--- 200ms 后并发 5 个 fast 请求 ---');
  const fasts = Array.from({ length: 5 }, async (_, i) => {
    const t0 = Date.now();
    const text = await fetch(`http://localhost:4718/fast`).then(r => r.text());
    console.log(`[fast #${i}] ${text.trim()}  耗时 ${Date.now() - t0}ms`);
  });

  await Promise.all([blockReq, ...fasts]);
  server.close();
});

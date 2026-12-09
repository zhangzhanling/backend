// 实验 1：池化观测
// 预期：Pool max=2，3 个并发任务，第 3 个排队；观察 totalCount/idleCount/waitingCount
const { Pool } = require('pg');
const cfg = require('./config');

async function main() {
  const pool = new Pool(cfg);   // max=2，来自 config
  const t0 = Date.now();
  const log = (tag) =>
    console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s] ${tag.padEnd(12)} total=${pool.totalCount} idle=${pool.idleCount} waiting=${pool.waitingCount}`);

  log('start');
  const jobs = [1, 2, 3].map((i) =>
    (async () => {
      log(`job${i} begin`);
      await pool.query('SELECT pg_sleep(1), $1 AS job_no', [i]);  // 每条睡 1 秒，模拟 SQL 执行耗时
      log(`job${i} end`);
    })()
  );

  const timer = setInterval(() => log('tick'), 300);
  await Promise.all(jobs);
  clearInterval(timer);
  log('all done');   // 关键观察点：全部完成后 total 是多少？连接被销毁了吗？
  await pool.end();
}

main().catch((e) => { console.error(e); process.exit(1); });

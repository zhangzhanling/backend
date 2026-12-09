// 实验 3：连接泄漏 → 池耗尽
// 预期：3 个连接借出后不归还（还带着开着的事务），第 4 个请求等 3 秒超时报错
// 运行期间请立刻在 pgAdmin 执行 2026-12-01-connection-pool.sql 里的实验 3 查询
const { Pool } = require('pg');
const cfg = require('./config');

async function main() {
  const pool = new Pool({ ...cfg, max: 3, connectionTimeoutMillis: 3000 });
  const log = (tag) =>
    console.log(`[${tag}] total=${pool.totalCount} idle=${pool.idleCount} waiting=${pool.waitingCount}`);

  // 泄漏：connect 后 BEGIN，但不 release
  // 注意：三个泄漏各 UPDATE 不同的行（id 1/2/101），避免行锁互撞——
  // 第一版脚本三人同改 id=2，泄漏#2 在等泄漏#1 的行锁，演示了 Q3"无锁超时=无限等"的现实版
  const rows = [1, 2, 101];
  for (let i = 0; i < 3; i++) {
    const c = await pool.connect();
    await c.query('BEGIN');
    await c.query('UPDATE exp_account SET balance = balance WHERE id = $1', [rows[i]]);  // 持锁
    console.log(`泄漏连接 #${i + 1}：BEGIN + UPDATE id=${rows[i]}，连接不还（脚本故意不 release）`);
  }
  log('after leak');

  console.log('现在发第 4 个请求（SELECT 1）……');
  try {
    await pool.query('SELECT 1');
    console.log('借到了？不该走到这里');
  } catch (e) {
    console.log('新请求报错（预期超时）：', e.message);
  }
  log('end');
  // 注意：脚本退出后连接进程被 OS 回收，泄漏被"重启"治好——但线上没有重启
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });

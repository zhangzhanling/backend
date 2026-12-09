// 实验 2：复现 Day 12 的坑——pool.query 拼事务
// 预期：BEGIN/UPDATE/COMMIT 分散在不同连接上；UPDATE 实际已自动提交；
//       COMMIT 报 WARNING: there is no transaction in progress（Day 10 实验亲见原文）
const { Pool } = require('pg');
const cfg = require('./config');

async function main() {
  const pool = new Pool({ ...cfg, max: 5 });

  const before = await pool.query('SELECT balance FROM exp_account WHERE id = 2');
  console.log('开始前 balance =', before.rows[0].balance);

  console.log('--- 错误示范：用 pool.query 拼事务 ---');
  await pool.query('BEGIN');
  console.log('BEGIN 执行完（连接已归还池，事务开在随机连接 A 上）');
  await pool.query('UPDATE exp_account SET balance = balance + 1 WHERE id = 2');
  console.log('UPDATE 执行完（可能落在连接 B → 不在事务中 → 自动提交）');

  // 用独立连接验证：另一个会话现在能看到修改吗？（不能 = 真的在事务里；能 = 已自动提交）
  const probe = await pool.connect();
  const mid = await probe.query('SELECT balance FROM exp_account WHERE id = 2');
  console.log('另一连接此刻看到的 balance =', mid.rows[0].balance, mid.rows[0].balance !== before.rows[0].balance ? '→ 已可见！事务根本没包住它' : '→ 不可见');
  probe.release();

  const r = await pool.query('COMMIT');
  console.log('COMMIT 回执 =', JSON.stringify(r), '（非空命令标签 或 WARNING 即为事务不存在铁证）');

  await pool.end();
}

main().catch((e) => { console.error(e); process.exit(1); });

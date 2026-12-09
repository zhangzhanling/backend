// 实验 4：idle in transaction 现场观察
// 一个连接 BEGIN + UPDATE 后挂 20 秒；期间用池里另一连接轮询 pg_stat_activity
const { Pool } = require('pg');
const cfg = require('./config');

async function main() {
  const pool = new Pool({ ...cfg, max: 5 });

  const sleeper = await pool.connect();
  await sleeper.query('BEGIN');
  await sleeper.query('UPDATE exp_account SET balance = balance WHERE id = 2');
  console.log('事务已开、UPDATE 已执行，现在挂着 20 秒不干活——观察 pg_stat_activity');

  const poll = setInterval(async () => {
    try {
      const r = await pool.query(
        `SELECT pid, state, now() - xact_start AS xact_age, query
         FROM pg_stat_activity
         WHERE state = 'idle in transaction' AND query LIKE '%exp_account%'`
      );
      r.rows.forEach((row) =>
        console.log(`  观察到：pid=${row.pid} state=${row.state} xact_age=${JSON.stringify(row.xact_age)} query=${row.query.trim().slice(0, 60)}`)
      );
      if (r.rows.length === 0) console.log('  （当前无 idle in transaction）');
    } catch (e) { console.log('  轮询报错：', e.message); }
  }, 4000);

  await new Promise((res) => setTimeout(res, 20000));
  clearInterval(poll);
  await sleeper.query('ROLLBACK');
  sleeper.release();
  console.log('ROLLBACK 完成，事务结束。再观察一次：');
  const after = await pool.query(
    `SELECT count(*) AS still_open FROM pg_stat_activity WHERE state = 'idle in transaction'`
  );
  console.log('  残余 idle in transaction 数 =', after.rows[0].still_open);
  await pool.end();
}

main().catch((e) => { console.error(e); process.exit(1); });

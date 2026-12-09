-- ============================================================
-- 模块 B · Day 15 连接池实验 · 现象观察 SQL
-- 配套 Node 脚本：labs/module-b/day15/exp1~exp4.js
-- 库：sandbox（exp_account 表）
-- ============================================================


-- ---------- 实验 2 补充验证（可选）：连接们各在哪 ----------
-- 跑 exp2 期间执行：能看到来自 Node 的多个 backend
SELECT pid, state, backend_start, query
FROM pg_stat_activity
WHERE application_name LIKE '%node%' OR client_addr IS NOT NULL
ORDER BY backend_start;


-- ---------- 实验 3：泄漏指纹 ----------
-- 跑 exp3 期间执行：3 个 idle in transaction 并排躺着 = 泄漏铁证
SELECT pid, state, now() - xact_start AS xact_age, query
FROM pg_stat_activity
WHERE state = 'idle in transaction'
ORDER BY xact_start;

-- 版本表思维：泄漏现场先数总数、按状态分组（Q5 三板斧第①步）
SELECT state, count(*)
FROM pg_stat_activity
GROUP BY state
ORDER BY 2 DESC;


-- ---------- 实验 4：锁阻塞链 ----------
-- 跑 exp4 期间执行：持锁者站着茅坑
SELECT pid, state, now() - xact_start AS xact_age, query
FROM pg_stat_activity
WHERE state = 'idle in transaction';

-- 谁被谁挡（Q7 判别法：锁竞争 vs 池耗尽）
SELECT pid, pg_blocking_pids(pid) AS blocked_by, query
FROM pg_stat_activity
WHERE cardinality(pg_blocking_pids(pid)) > 0;


-- ---------- 通用止血（实验 3/4 收尾时用） ----------
-- SELECT pg_terminate_backend(<pid>);
-- 注意：cancel 只取消语句，terminate 才是杀连接（Q5 验收点）

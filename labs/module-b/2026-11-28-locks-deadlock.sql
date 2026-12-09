-- =====================================================================
-- B4 Day 11 实验：锁等待 / 死锁 / idle in transaction
-- 日期：2026-11-28 ｜ 库：sandbox ｜ 工具：pgAdmin 三个查询窗口（每窗口 = 独立会话）
-- 结论以注释形式附于各实验末尾，重跑可复现
-- 注意：pg_locks 无 query 列（出题笔误已修正）；锁等待观察对象是 transactionid 而非"行"
-- =====================================================================

-- 准备：确保初始数据
UPDATE exp_account SET balance = 100.00 WHERE id = 1;
UPDATE exp_account SET balance = 50.00 WHERE id = 2;

-- ---------------------------------------------------------------------
-- 实验 1：锁等待现场（对应 Q4：RC 写冲突 = 等待后覆盖）
-- ---------------------------------------------------------------------
-- 会话 A:                                  会话 B:
BEGIN;                                    BEGIN;
UPDATE exp_account                        UPDATE exp_account
  SET balance = 500 WHERE id = 1;          SET balance = 888 WHERE id = 1;
-- 未提交                                  -- B 无任何回显、光标停住 = 挂起等待
ROLLBACK;                                 -- A 回滚后 B 立即执行：
                                          -- UPDATE 1, Query returned successfully in 2 min 25 secs

-- 第三会话（观察窗）现场：
-- pg_locks WHERE NOT granted:
--   pid=36028  mode=ShareLock  granted=false  transactionid=849
--     → B 等的不是"行锁"，而是先动事务（849）的 ShareLock：PG 的做法是"等那个事务结束"
-- pg_stat_activity:
--   pid=36028  state=active  wait_event_type=Lock  wait_event=transactionid
--   xact_age=00:01:25（B 自己事务的开启时长，卡着不动所以一直涨）

-- 结论（2026-11-28 已验证）：
-- 写冲突时后到事务挂起等待；锁等待的观察对象永远是"某个事务"（transactionid 锁）。
-- pg_locks（谁没拿到锁）+ pg_stat_activity（在等什么、等多久）按 pid 对上 = 完整现场。

-- ---------------------------------------------------------------------
-- 实验 2：亲手制造死锁（对应 Q5/Q6）
-- ---------------------------------------------------------------------
-- 卫生纪律：每窗口先确认无残留事务（WARNING: there is already a transaction in progress =
--           上个事务未收尾，实验收尾必 ROLLBACK/COMMIT）

-- 会话 A (pid 29900):                        会话 B (pid 49776):
BEGIN;                                     BEGIN;
UPDATE exp_account                         UPDATE exp_account
  SET balance = 500 WHERE id = 1;           SET balance = 600 WHERE id = 2;
UPDATE exp_account                         UPDATE exp_account
  SET balance = 501 WHERE id = 2;           SET balance = 601 WHERE id = 1;
-- A 卡在第 3 步：等 B 的事务 852（普通等待）   -- B 卡在第 4 步：等 A 的事务 851 → 此刻成环 = 死锁
-- 约 1 秒（deadlock_timeout）后，牺牲者窗口报错：
--   ERROR: deadlock detected
--   Process 29900 waits for ShareLock on transaction 851; blocked by process 49776.
--   Process 49776 waits for ShareLock on transaction 852; blocked by process 29900.
--   SQL state: 40P01
--   Context: while updating tuple (0,14) in relation "exp_account"
-- 另一窗口（49776）存活并拿到锁，UPDATE 成功。两窗口均 ROLLBACK 收尾。

-- 结论（2026-11-28 已验证）：
-- 第 3 步是普通等待，第 4 步循环成环死锁才形成；PG 检测（1s）杀代价最小者（40P01），
-- 报错 Detail 里的等待链就是排查死锁的全部线索。

-- ---------------------------------------------------------------------
-- 实验 3：idle in transaction 持锁亲眼看（对应 Q8：全接口卡死的元凶原型）
-- ---------------------------------------------------------------------
-- 会话 A（模拟忘提交的应用）:
BEGIN;
UPDATE exp_account SET balance = 700 WHERE id = 1;
-- 停手，什么都不做

-- 会话 B（模拟受害业务）:
BEGIN;
UPDATE exp_account SET balance = 888 WHERE id = 1;   -- 挂起等待

-- 第三会话（DBA 排查）:
SELECT pid, state, now() - xact_start AS xact_age, left(query, 50)
FROM pg_stat_activity
WHERE state <> 'idle' ORDER BY xact_age DESC;
-- 实际观测（2026-11-28）：
--   窗口 A：state = idle in transaction，xact_age 两次观测 00:02:31 → 00:03:28（无人收敛地涨）
--   窗口 B：active + wait_event_type=Lock，排队等待

-- 结论（2026-11-28 已验证）：
-- idle in transaction = 事务开着不提交、行锁一直攥着；锁随事务结束才释放，与是否在干活无关。
-- 线上处置：pg_terminate_backend(元凶pid) 杀会话 → 事务回滚、锁释放、队列疏通。
-- CPU 低 + 全接口卡 = 找 idle in transaction 老人，不是找死锁（死锁是秒级报错）。

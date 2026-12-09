-- =====================================================================
-- B4 Day 10 实验：隔离级别与 MVCC
-- 日期：2026-11-18 ｜ 库：sandbox ｜ 工具：pgAdmin 两个查询窗口（每窗口 = 独立会话）
-- 结论以注释形式附于各实验末尾，重跑可复现
-- =====================================================================

-- 准备：确保初始数据
UPDATE exp_account SET balance = 100.00 WHERE id = 1;
UPDATE exp_account SET balance = 50.00 WHERE id = 2;

-- ---------------------------------------------------------------------
-- 实验 1：READ COMMITTED 的不可重复读
-- ---------------------------------------------------------------------
-- 会话 A:                                            会话 B:
BEGIN;                                               BEGIN;
SELECT balance FROM exp_account                      UPDATE exp_account
  WHERE id = 1;  -- 100                              SET balance = 999 WHERE id = 1;
                                                     COMMIT;
SELECT balance FROM exp_account
  WHERE id = 1;  -- 实际看到：999  ← 不可重复读（RC 下合法）
COMMIT;

-- 结论（2026-11-18 已验证）：
-- RC 的快照粒度是每条语句：t6 是全新语句建立全新快照，B 已提交 → 看到 999。
-- 判断口诀：可见性永远看"这条语句建快照那一刻别的事务提交了吗"。

-- ---------------------------------------------------------------------
-- 实验 2：REPEATABLE READ 快照一致性 + UPDATE 报错
-- 注意：首次尝试因事务提前结束报 "WARNING: there is no transaction in progress"，
--       UPDATE 落入 autocommit 直接改了数据（已重置）。教训：每步确认 psql/pgAdmin 回显再往下走。
-- ---------------------------------------------------------------------
UPDATE exp_account SET balance = 100.00 WHERE id = 1;   -- 重置

-- 会话 A:                                              会话 B:
BEGIN ISOLATION LEVEL REPEATABLE READ;                 BEGIN;
SELECT balance FROM exp_account                        UPDATE exp_account
  WHERE id = 1;  -- 100                                SET balance = 999 WHERE id = 1;
                                                       COMMIT;
SELECT balance FROM exp_account
  WHERE id = 1;  -- 100（事务级快照不受 B 提交影响）
UPDATE exp_account SET balance = balance - 50 WHERE id = 1;
-- 实际报错（SQL state: 40001，可捕获重试）：
-- ERROR: could not serialize access due to concurrent update
-- 事务已进入 aborted 状态，只能：
ROLLBACK;

-- 结论（2026-11-18 已验证）：
-- RR 下基于旧快照 UPDATE 被并发提交修改过的行 → first-committer-wins 报错杀事务。
-- RR 防丢失更新 = 用报错强制重试（重试时建新快照看到 999，基于新值再改，B 的修改不被吞）。
-- 对比：RC 下冲突结果是"错的数据"（后写覆盖）；RR 下冲突结果是"报错"。

-- ---------------------------------------------------------------------
-- 实验 3：亲手验证"PostgreSQL 无脏读"（Day 9 薄弱项 #1 销项实验）
-- ---------------------------------------------------------------------
UPDATE exp_account SET balance = 50.00 WHERE id = 2;   -- 重置

-- 会话 A:                                              会话 B:
BEGIN ISOLATION LEVEL READ UNCOMMITTED;                BEGIN;
UPDATE exp_account                                     SELECT balance FROM exp_account
  SET balance = 888 WHERE id = 2;                      WHERE id = 2;
-- 不提交！                                              -- 实际看到：50（旧值）
-- 会话 A 随后 ROLLBACK;

-- 结论（2026-11-18 已验证）：
-- READ UNCOMMITTED 下 B 仍读到旧值——PG 的 RU 按 RC 运行，未提交数据任何级别不可见，
-- 脏读在机制上不可能（快照 + CLOG 判断，无"允许读未提交"的选项）。

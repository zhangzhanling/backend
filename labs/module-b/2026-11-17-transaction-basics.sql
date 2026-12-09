-- =====================================================================
-- B4 Day 9 实验：事务基础（回滚 / aborted 状态 / SAVEPOINT）
-- 日期：2026-11-17 ｜ 库：sandbox ｜ 工具：pgAdmin 两个查询窗口（每窗口 = 独立会话）
-- 结论以注释形式附于各实验末尾，重跑可复现
-- =====================================================================

-- 准备（会话 A 执行一次，可反复重跑）
CREATE TABLE IF NOT EXISTS exp_account (
  id int PRIMARY KEY,
  balance numeric(10,2) NOT NULL CHECK (balance >= 0)
);
INSERT INTO exp_account VALUES (1, 100.00), (2, 50.00)
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------
-- 实验 1：未提交的修改，别人看不见
-- ---------------------------------------------------------------------
-- 会话 A:
BEGIN;
UPDATE exp_account SET balance = 999 WHERE id = 1;
SELECT balance FROM exp_account WHERE id = 1;   -- 会话 A 看到：999（本事务可见自己未提交的修改）

-- 会话 B（新开窗口）:
SELECT balance FROM exp_account WHERE id = 1;   -- 会话 B 看到：100

-- 结论（2026-11-17 已验证）：
-- PostgreSQL 中未提交数据其他事务永远不可见，与隔离级别无关（无脏读）；ROLLBACK 后双方都看到 100。
-- 999 曾物理写进表里，只是被标记不可见，最终由 VACUUM 清理。

-- 会话 A 收尾:
ROLLBACK;
SELECT balance FROM exp_account WHERE id = 1;   -- 双方均看到：100.00

-- ---------------------------------------------------------------------
-- 实验 2：语句报错 → 事务整体报废（aborted 状态）
-- ---------------------------------------------------------------------
-- 会话 A:
BEGIN;
UPDATE exp_account SET balance = 200 WHERE id = 1;   -- UPDATE 1，正常
UPDATE exp_account SET balance = -10 WHERE id = 2;
-- 实际报错（SQL state: 23514）：
-- ERROR: new row for relation "exp_account" violates check constraint "exp_account_balance_check"
-- Failing row contains (2, -10.00).

SELECT balance FROM exp_account WHERE id = 1;        -- 不 ROLLBACK 直接查，实际报错（SQL state: 25P02）：
-- ERROR: current transaction is aborted, commands ignored until end of transaction block

-- 结论（2026-11-17 已验证）：
-- 事务中任何语句报错 = 整个事务报废，只能 ROLLBACK，且此前所有成功语句一并作废——原子性的强制执行。
-- 报错后连 SELECT 都被拒绝，绝不允许带着半个坏事务 COMMIT。

ROLLBACK;

-- ---------------------------------------------------------------------
-- 实验 3：SAVEPOINT 部分回滚
-- ---------------------------------------------------------------------
BEGIN;
UPDATE exp_account SET balance = 111 WHERE id = 1;
SAVEPOINT sp1;
UPDATE exp_account SET balance = 222 WHERE id = 1;
SELECT balance FROM exp_account WHERE id = 1;   -- 222（本会话看得到自己未提交的修改）
ROLLBACK TO SAVEPOINT sp1;
SELECT balance FROM exp_account WHERE id = 1;   -- 111（只撤销标记点之后的操作）
COMMIT;
SELECT balance FROM exp_account WHERE id = 1;   -- 111（COMMIT 提交的是回退后剩余的状态，不是 BEGIN 之前的 100）

-- 结论（2026-11-17 已验证）：
-- SAVEPOINT 是事务内的回退标记：ROLLBACK TO 只撤销标记点之后的操作，事务继续存活，
-- 最终 COMMIT 的是回退后剩余的状态。

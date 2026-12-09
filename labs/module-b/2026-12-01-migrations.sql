-- =====================================================================
-- B5 Day 14 实验：迁移版本化闭环 + 部分唯一索引实锤
-- 日期：2026-12-01 ｜ 库：sandbox
-- 教训索引：① CHECK 拦截暴露实验设计缺陷（恒真测试无意义）
--           ② 回滚后结构真消失（"加完又测"先检查状态）
-- =====================================================================

-- ① 版本记录表："哪些迁移已应用"的唯一事实来源
CREATE TABLE IF NOT EXISTS schema_migrations (
  version bigint PRIMARY KEY,
  name text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
);

-- ② 应用 0001_add_note_to_exp_account.sql 的 UP
BEGIN;
ALTER TABLE exp_account ADD COLUMN note text;
COMMIT;
INSERT INTO schema_migrations (version, name) VALUES (1, 'add_note_to_exp_account');

-- ③ 回滚演练（0001 的 DOWN）
BEGIN;
ALTER TABLE exp_account DROP COLUMN note;
COMMIT;
DELETE FROM schema_migrations WHERE version = 1;
-- 亲证：回滚后再 INSERT note 值 → 报错"列不存在"——结构真的回去了

-- ④ 教训一：试图造负余额测试，被 CHECK 拦截（exp_account 自 Day 9 带 balance >= 0）
-- UPDATE exp_account SET balance = -5 WHERE id = 1;
-- ERROR: new row for relation "exp_account" violates check constraint "exp_account_balance_check"
-- 结论：原实验设计（UNIQUE (id) WHERE balance > 0）恒真，不可能失败的测试证明不了任何东西

-- ⑤ 重新应用 0001（模拟新环境部署——迁移文件的复用性）
BEGIN;
ALTER TABLE exp_account ADD COLUMN note text;
COMMIT;
INSERT INTO schema_migrations (version, name) VALUES (1, 'add_note_to_exp_account');

-- ⑥ 部分唯一索引实锤（唯一键 note，谓词 balance > 0）
DROP INDEX IF EXISTS exp_account_positive_balance_idx;
CREATE UNIQUE INDEX exp_account_note_partial_idx
  ON exp_account (note) WHERE balance > 0;

-- 用例 1：正余额 + 'vip' → INSERT 0 1 ✅
INSERT INTO exp_account (id, balance, note) VALUES (101, 100.00, 'vip');

-- 用例 2：正余额 + 'vip' → ERROR: duplicate key value violates unique constraint
--   "exp_account_note_partial_idx" Key (note)=(vip) already exists. (23505) ✅
INSERT INTO exp_account (id, balance, note) VALUES (102, 50.00, 'vip');

-- 用例 3：零余额（不满足谓词 → 不进索引）+ 'vip' → INSERT 0 1 ✅
INSERT INTO exp_account (id, balance, note) VALUES (103, 0.00, 'vip');

SELECT id, balance, note FROM exp_account WHERE note = 'vip';
-- 结论（2026-12-01 已验证）：唯一约束只对满足谓词的行生效——部分索引的"条件唯一"语义。
-- 真实业务形态：UNIQUE (user_id, email) WHERE is_primary（每用户仅一个主邮箱）

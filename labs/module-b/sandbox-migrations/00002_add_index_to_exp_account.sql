-- ============================================================
-- 0002_add_index_to_exp_account.sql
-- 2026.12.1 依赖（0001_add_note_to_exp_account.sql）
-- 说明：给exp_account新增部分唯一索引
-- ============================================================



-- === UP ===
BEGIN;

ALTER UNIQUE INDEX exp_account_positive_balance_idx ON exp_account (id) WHERE balance > 0;


COMMIT;


-- === DOWN === 

-- BEGIN;

-- DROP INDEX IF EXISTS exp_account_positive_balance_idx;

-- COMMIT;
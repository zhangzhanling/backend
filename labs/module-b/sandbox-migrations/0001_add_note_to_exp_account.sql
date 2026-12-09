-- ============================================================
-- 0001_add_note_to_exp_account.sql
-- 2026.12.1 依赖（无依赖）
-- ============================================================



-- === UP ===
BEGIN;

ALTER TABLE exp_account ADD COLUMN note text;


COMMIT;


-- === DOWN === 

-- BEGIN;

-- ALTER TABLE exp_account DROP COLUMN note;

-- COMMIT;
-- ============================================================
-- 20261203_roles.sql — 主项目双账号制落地（Day 16 Q6，手动执行，属集群级对象不进迁移）
-- ⚠️ 在 postgres 身份、**knowledge_base 库**下执行：
--    psql -U postgres -d knowledge_base -f 20261203_roles.sql
--    原因：表级 GRANT 是库内对象——连错库时库级 GRANT（CONNECT）能跨库成功、
--    表级全部静默错位（2026-12-03 实踩），脚本"半成功"最具迷惑性。
-- ============================================================

-- ---------- 迁移账号：DDL，CI/CD 持有，仅部署时使用 ----------
-- CREATE ROLE 无 IF NOT EXISTS——用 DO 块兜底幂等，脚本可重跑
DO $$
BEGIN
  CREATE ROLE kb_migrate LOGIN PASSWORD 'migrate_strong_pwd'
    NOSUPERUSER NOCREATEDB NOCREATEROLE;
EXCEPTION WHEN duplicate_object THEN
  RAISE NOTICE 'kb_migrate 已存在，跳过创建';
END $$;

GRANT CONNECT ON DATABASE knowledge_base TO kb_migrate;
GRANT USAGE ON SCHEMA public TO kb_migrate;
GRANT CREATE ON SCHEMA public TO kb_migrate;   -- DDL 权力仅限于此库此 schema
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO kb_migrate;

-- ---------- 应用账号：三层最小权限，应用服务器持有，日常运行时 ----------
DO $$
BEGIN
  CREATE ROLE kb_app LOGIN PASSWORD 'app_strong_pwd'
    NOSUPERUSER NOCREATEDB NOCREATEROLE;
EXCEPTION WHEN duplicate_object THEN
  RAISE NOTICE 'kb_app 已存在，跳过创建';
END $$;

GRANT CONNECT ON DATABASE knowledge_base TO kb_app;   -- 库级
GRANT USAGE  ON SCHEMA public TO kb_app;            -- schema 级
-- 表级按主项目最小集（M3 已验收口径）：
GRANT SELECT, INSERT, UPDATE ON "user"           TO kb_app;  -- 注册/鉴权/资料
GRANT SELECT, INSERT, UPDATE ON resource         TO kb_app;
GRANT SELECT, INSERT, UPDATE ON resource_content TO kb_app;
GRANT SELECT, INSERT, UPDATE ON tag              TO kb_app;
GRANT SELECT, INSERT, UPDATE ON resource_tag     TO kb_app;
GRANT SELECT, INSERT, UPDATE ON collection       TO kb_app;
GRANT SELECT, INSERT ON collection_item          TO kb_app;  -- 收藏关系只增不改（取消收藏走 DELETE? 见下注）
GRANT SELECT, INSERT, UPDATE ON document         TO kb_app;

-- 注：collection_item 未授 UPDATE——收藏关系是事实记录，业务上无修改路径；
--     若未来需要"移动收藏"功能，单独评审再授。DELETE 未授同理（按设计取消收藏=删行，
--     若产品需要该功能，评审后 GRANT DELETE）。
-- kb_app 零 DDL：CREATE/ALTER/DROP 一律 42501。

-- ---------- 验证清单（用 kb_app 连接后逐项执行）----------
-- SELECT id FROM "user" LIMIT 1;                              -- 预期：可读
-- INSERT INTO collection_item (collection_id, resource_id)  -- 预期：按业务约束
--   VALUES (1, 1);
-- DROP TABLE resource;                                        -- 预期：42501 必须是属主/权限不足
-- CREATE TABLE hack (id int);                                 -- 预期：42501 对模式 public 权限不够

-- ---------- 回收 ----------
-- REVOKE ALL ON ALL TABLES IN SCHEMA public FROM kb_app;
-- REVOKE CONNECT ON DATABASE knowledge_base FROM kb_app;
-- DROP ROLE kb_app;

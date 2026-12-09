-- =====================================================================
-- B4 Day 12 实验：并发控制三方案（悲观锁 / 乐观锁 / ON CONFLICT）
-- 日期：2026-11-30 ｜ 库：sandbox ｜ 工具：pgAdmin 两个查询窗口
-- 结论以注释形式附于各实验末尾
-- =====================================================================

-- 实验纪律（本次新增教训）：
-- ① 对打实验开始前先 SELECT 确认初始状态（"先看现场，别假设现场"）；
-- ② 预期/实际/时序三者对不上时，先怀疑观察过程，不是怀疑理论（实验 2 首跑矛盾数据案）；
-- ③ TRUNCATE/DDL 会卡在被遗忘的事务上——排查 pg_stat_activity 找 idle in transaction 元凶（实验 3 真实上演）。

-- ---------------------------------------------------------------------
-- 实验 1：悲观锁对打——锁挡锁、不挡读
-- ---------------------------------------------------------------------
-- 会话 A:                                    会话 B:
BEGIN;                                      BEGIN;
SELECT balance FROM exp_account             SELECT balance FROM exp_account
  WHERE id = 1 FOR UPDATE;                    WHERE id = 1 FOR UPDATE;
-- A 拿到行锁                                  -- B 挂起等待（实测）
                                            -- A: COMMIT 后 B 立即返回结果
-- 对照：普通 SELECT（无 FOR UPDATE）时，B 完全不受影响——MVCC 快照读

-- 结论（2026-11-30 已验证）：
-- FOR UPDATE 是真实行锁，后来者锁等待；普通 SELECT 读快照，锁与读共存。

-- ---------------------------------------------------------------------
-- 实验 2：乐观锁的"匹配 0 行"现场
-- 首跑记录：B 报 affected 1 / 最终 150,2 —— 数据内部矛盾（B 先写则 version 变 2，
-- A 的 WHERE version=1 不可能成功），判定为窗口顺序记错。重置后重跑：
-- ---------------------------------------------------------------------
ALTER TABLE exp_account ADD COLUMN IF NOT EXISTS version int NOT NULL DEFAULT 1;
UPDATE exp_account SET balance = 100.00, version = 1 WHERE id = 1;

-- 窗口 A:                                      窗口 B:
BEGIN;                                          BEGIN;
SELECT balance, version FROM exp_account        SELECT balance, version FROM exp_account
  WHERE id = 1;  -- 双方均见 version=1            WHERE id = 1;
UPDATE exp_account                              UPDATE exp_account
SET balance = 150, version = version + 1        SET balance = 200, version = version + 1
WHERE id = 1 AND version = 1;                   WHERE id = 1 AND version = 1;
-- A: UPDATE 1                                   -- B: UPDATE 0 ← 乐观锁验证失败
COMMIT;                                         ROLLBACK;
-- 最终：balance = 150, version = 2（A 完整保留，B 的覆盖被平静拒绝）

-- 结论（2026-11-30 重跑已验证）：
-- 乐观锁不锁任何人；后写者的 UPDATE 匹配 0 行（不是报错），数据保持某个完整版本。

-- ---------------------------------------------------------------------
-- 实验 3：ON CONFLICT 幂等验证（含两次事故教学）
-- 事故 1：TRUNCATE 卡死 → 第三会话查 pg_stat_activity 发现 idle in transaction 元凶
--         （Day 11 Q8 理论真实上演），terminate 后放行；
-- 事故 2：第二遍未做 affected rows 门控、照样执行 UPDATE → favorite_count = 2
--         ——精确复现 Day 9 Q8"重试重复计数"病灶；加门控后重跑通过。
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS exp_favorite (
  user_id int NOT NULL,
  resource_id int NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, resource_id)
);
CREATE TABLE IF NOT EXISTS exp_res (
  id int PRIMARY KEY,
  favorite_count int NOT NULL DEFAULT 0
);
TRUNCATE exp_favorite;
INSERT INTO exp_res VALUES (42, 0) ON CONFLICT (id) DO NOTHING;
UPDATE exp_res SET favorite_count = 0 WHERE id = 42;

-- 第一遍（首次请求）:
BEGIN;
INSERT INTO exp_favorite (user_id, resource_id) VALUES (7, 42)
ON CONFLICT (user_id, resource_id) DO NOTHING;    -- affected = 1
UPDATE exp_res SET favorite_count = favorite_count + 1 WHERE id = 42;   -- 执行：0 → 1
COMMIT;

-- 第二遍（模拟超时重试，应用层门控：affected = 0 → 跳过 UPDATE）:
BEGIN;
INSERT INTO exp_favorite (user_id, resource_id) VALUES (7, 42)
ON CONFLICT (user_id, resource_id) DO NOTHING;    -- affected = 0
-- ★ 门控：不执行 UPDATE ★
COMMIT;

-- 最终验证：
SELECT COUNT(*) FROM exp_favorite;              -- 1（无重复明细）
SELECT favorite_count FROM exp_res WHERE id = 42; -- 1（无重复计数）

-- 结论（2026-11-30 已验证）：
-- 唯一约束 + ON CONFLICT DO NOTHING 保明细幂等；affected rows 门控保计数精确；
-- 重试 N 次效果恒等于成功执行一次。

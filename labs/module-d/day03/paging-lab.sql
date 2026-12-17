-- 实验 D3：OFFSET vs Keyset 深分页计时 + 排序注入亲验（Day 3，模块 D）
-- 数据：sandbox.t_bm（10 万行，id 整型主键）
-- 运行：
--   export PGPASSWORD=a123456
--   "D:/soft/PostgreSQL18/bin/psql.exe" -h localhost -U postgres -d sandbox -f labs/module-d/day03/paging-lab.sql
-- 记录方式：每组的 Execution Time 抄下来，填到文件末尾的结论表里。

\timing on

-- ========== 第 1 组：OFFSET 第 1 页 vs 第 5000 页（每页 20 条）==========
-- 观察点：Planning/Execution Time、Buffers（shared hit 的数量级差异）

EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM t_bm ORDER BY id LIMIT 20 OFFSET 0;

EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM t_bm ORDER BY id LIMIT 20 OFFSET 99980;   -- 第 5000 页

-- ========== 第 2 组：Keyset 同深度对比 ==========
-- 先取第 5000 页的起跑线（= 第 5000 页第一行的 id）：
SELECT id FROM t_bm ORDER BY id OFFSET 99980 LIMIT 1;

-- 把上面查到的 id 填进下面 WHERE id > ?（预期 cursor = 99981 左右）：
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM t_bm WHERE id > 99981 ORDER BY id LIMIT 20;

-- 第 3 测：Keyset 连翻模拟——连续 5 页的游标传递，体会"成本与深度无关"
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM t_bm WHERE id > 99981 ORDER BY id LIMIT 20;

-- ========== 第 3 组：ORDER BY 注入亲验（标识符拼接为什么致命）==========
-- 3.1 ORDER BY 接受任意表达式——不是"只能排序"：
SELECT id, version() AS leaked FROM t_bm ORDER BY (SELECT 1) LIMIT 1;
-- 3.2 盲注形态：用排序方向探测数据（CASE 条件成立→正序，不成立→倒序，看第一行是谁）
SELECT id FROM t_bm
ORDER BY CASE WHEN (SELECT count(*) FROM t_bm WHERE id < 100) > 50 THEN id ELSE -id END
LIMIT 1;
-- 3.3 cursor 拖库边界（Q4 的 SQL 版）：
SELECT count(*) FROM t_bm WHERE id > 0;      -- {"id":0} 的代价：全表
SELECT count(*) FROM t_bm WHERE id > 2000000000;  -- 超大 cursor：0 行 + 边界探测

-- ========== 结论记录表（填完贴给我）==========
-- | 查询 | Execution Time | shared hit |
-- | OFFSET 第1页 | 0.153ms | 3 |
-- | OFFSET 第5000页 | 16.162ms | 816 |
-- | Keyset 第5000页 | 0.026ms | 3 |
-- 三个问题：
-- 1. OFFSET 从第 1 页到第 5000 页，耗时倍数是多少？Keyset 的"第 5000 页"和第 1 页相比呢？
-- 2. 看 Execution Time 之外的证据：两组查询的 Buffers(shared hit) 差多少？这说明了什么？
-- 3. 3.2 的盲注查询如果返回的第 1 行是 t_bm 里 id 最小的行，说明 (SELECT count(*)...) 的条件是真还是假？

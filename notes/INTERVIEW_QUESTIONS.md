# 面试题库（INTERVIEW_QUESTIONS）

> 用途：便携面试复习卡组——只收题干、标准答案、追问方向与易错提醒。
> 详细作答过程、批改记录、实验现象见各 `MODULE_B_DAY0X.md` 文件，本文件不重复维护。
> 维护规则：每次问答练习后把新题的标准答案沉淀到这里；真实面试被问住的题 48 小时内补录。
> 标准答案以批改确认后的正确结论为准。

---

## 题组 9：事务基础与 ACID（B4 Day 9，2026-11-16/17）

### Q1. 什么是事务？为什么需要事务？

**标准答案：事务是一组操作构成的"逻辑工作单元"，数据库把它当作一个不可分割的整体对待；其外在表现是原子性——要么全部提交成功，要么全部回滚，不存在成功一半的状态。需要事务是因为真实业务操作由多条语句组成（如转账 = A 扣款 + B 入账），只成功一半会产生不一致数据（钱扣了没到账）。**

追问方向：① 前两条已写入第三条报错时，前两条此刻对其他会话可见吗？② ROLLBACK 时数据怎么消失、物理上落盘过吗？

**追问标准答案：① 在 PostgreSQL 中永远不可见，与隔离级别无关——Postgres 的 READ UNCOMMITTED 名义存在、实际按 READ COMMITTED 运行，脏读在 Postgres 任何级别都不发生（与 MySQL InnoDB 的 READ UNCOMMITTED 真有脏读不同）。② 修改已物理写进数据页（heap），每行带 xmin 记录写入事务；ROLLBACK 只是将事务在提交状态日志中标记为 aborted，数据原地保留、靠可见性规则对其他事务隐藏，死元组由 VACUUM 稍后物理清除——长事务会阻碍 VACUUM 导致表膨胀。**

易错提醒（本人错两次）：答"取决于隔离级别，READ UNCOMMITTED 可见"是教科书答案，在 Postgres 语境下是错的。

### Q2. 解释 ACID 四个特性及 PostgreSQL 的实现。

**标准答案：原子性（Atomicity）= 事务是不可分割的整体，全成或全败，Postgres 靠 MVCC 可见性规则 + 中止标记实现回滚，WAL 负责崩溃恢复；一致性（Consistency）= 事务执行前后数据库都满足所有定义好的规则（唯一约束、外键、CHECK、NOT NULL + 应用层业务规则），一致性是目的，原子性和隔离性是手段，约束和业务校验是规则——数据库只保证约束层面，业务正确性是应用层的责任；隔离性（Isolation）= 并发事务互不干扰，Postgres 用 MVCC 快照实现，配合三级真实隔离级别；持久性（Durability）= COMMIT 后哪怕断电数据也不丢，实现方式是 WAL——COMMIT 成功的真正含义是 WAL 已刷盘（fsync），数据页可延迟写入，断电后靠 WAL 重放恢复。**

追问方向：余额 150 执行 `UPDATE ... SET balance = balance - 200 WHERE balance >= 200`（匹配 0 行）后接着给另一账户 +200，会怎样？

**追问标准答案：UPDATE 匹配 0 行不是错误，语句完全合法，事务可正常 COMMIT——结果一个账户凭空多出 200，系统不一致而数据库毫无意见。数据库不知道业务意图，语句不报错 ≠ 业务正确；正确做法是应用层检查受影响行数，为 0 则主动 ROLLBACK。另外：事务中任何语句报错（如 CHECK 违反，SQLSTATE 23514），整个事务立即进入 aborted 状态（25P02），之后连 SELECT 都被拒绝、只允许 ROLLBACK，且此前所有成功语句一并作废——这就是原子性的强制执行。CHECK 兜得住单行字段级规则，兜不住跨行跨表业务规则。**

易错提醒：一致性答"数据对得上"是同义反复，必须答到"满足所有定义好的规则 + 手段/规则分层"。

### Q3. BEGIN / COMMIT / ROLLBACK / SAVEPOINT 是什么？SAVEPOINT 解决什么问题？

**标准答案：BEGIN 开启事务（本质是关闭 autocommit，之后语句处于未提交状态）；COMMIT 使全部修改永久生效；ROLLBACK 丢弃全部修改并结束事务；SAVEPOINT 是事务内部的回退标记，`ROLLBACK TO SAVEPOINT` 只撤销标记点之后的操作、事务不结束仍继续存活，最终 COMMIT 提交的是回退后剩余的状态。解决"一个事务里部分操作绝不能丢、部分失败可容忍"的问题：典型场景是批量导入（单条失败 ROLLBACK TO 跳过，不废掉整批）和订单主单必须成功 + 附属操作可降级。注意：回滚到某点会连带销毁它之后的所有 SAVEPOINT，但该点本身仍有效可再次回滚。**

追问陷阱：`BEGIN → x=1 → SAVEPOINT s1 → x=2 → SAVEPOINT s2 → x=3 → ROLLBACK TO s1 → COMMIT`，最终 x=1（提交的是回退到 s1 之后的状态，不是 BEGIN 之前）。

### Q4. 什么是 autocommit？单独执行一条 UPDATE 时处于什么事务状态？对多语句原子性意味着什么？

**标准答案：autocommit 模式下每条独立语句被自动包成一个事务、成功即自动 COMMIT（psql 和 Node pg 驱动默认开启）。PostgreSQL 不存在"事务之外"的状态——每条语句都运行在事务中，autocommit 的区别只是"每条一个事务"还是"多条共享一个事务"。因此不显式 BEGIN 顺序执行多条写入时，前面的语句各自已提交，后面失败无法回滚——任何涉及多条写入的业务必须显式包裹事务，且多条语句要发给同一连接。**

易错提醒：`UPDATE` 匹配不到行不报错（0 行匹配）——日志类更新是否成功必须检查受影响行数。

### Q5. 事务里的 SELECT 会加锁吗？其他会话能否同时修改这行？

**标准答案：普通 SELECT 在 PostgreSQL 中不加锁。它读的是事务视角下的快照（某个时间点已提交数据的静态视图），因此读不阻塞写、写不阻塞读——这就是 MVCC 解决读写冲突的方式。**

追问方向：既然 SELECT 不加锁，丢失更新（两人同时读 v1、各自改、后写覆盖先写）怎么发生的？数据库有什么机制防？

**追问标准答案：不是数据库的错。缝隙在应用层"读 → 改 → 写"（read-modify-write）跨越多条语句的时间窗口：B 在窗口内提交修改，A 基于旧数据 v1 计算后写回——A 的 UPDATE 执行成功，只是把过期决策覆盖了；数据库保证单条语句原子性，不保证基于旧数据的决定仍然成立。三类防护：① 悲观锁 `SELECT ... FOR UPDATE` 读时锁住行（冲突率高、失败代价大的场景：扣库存、扣款；代价是阻塞 + 死锁风险）；② 乐观锁 version 列，UPDATE 带 `WHERE version = 读到的版本`，匹配 0 行即冲突（读多写少场景：编辑资料、文档协作；跨库通用、不依赖数据库锁）；③ 提高隔离级别到 REPEATABLE READ，基于旧快照 UPDATE 被并发修改过的行会报 could not serialize 错误被迫重试——用报错阻止丢失更新。**

### Q6. 为什么不推荐大批量修改放在一个大事务里？

**标准答案：五大危害——① 长时间持有大量行锁：改了 100 万行，锁从 BEGIN 攥到 COMMIT，期间碰这些行的事务全部排队、死锁概率大增；② VACUUM 失效导致表膨胀：长事务看得见旧版本，VACUUM 不敢清理死元组，表和索引膨胀、磁盘暴涨、查询变慢——长事务是 Postgres 表膨胀的头号原因；③ 回滚代价巨大：跑了 9 分钟改 90 万行时失败，全部作废且回滚期间锁不放；④ 复制延迟：大事务在 WAL 是一大坨，备库重放完才追上，主从延迟飙升；⑤ 快照过旧：期间其他事务的统计结果失真。正确姿势：分批提交（每批 1000–5000 行一个事务）+ 批间幂等；大报表不与业务写入共用长事务。**

### Q7. 场景：收藏接口两次 UPDATE（明细 + 计数）无事务，客户端超时重试。会发生什么？怎么改？

**标准答案：三类问题：① 第一次请求写了一半崩溃 → 明细有了计数没加（不一致）；② 重试把两条 UPDATE 再执行一遍 → 计数 +2；③ 重试产生重复明细。关键：事务解决"一次执行内部的原子性"，解决不了"同一个请求被执行了两次"——重试是两次独立执行。完整方案三层防护：① 明细表加唯一约束 `UNIQUE(user_id, resource_id)`（幂等的地基）；② `INSERT ... ON CONFLICT DO NOTHING`（重试时插入无害）；③ 应用层检查 affected rows，只有"新插入成功"才执行计数 +1——用"匹配行数"传递业务判断。**

---

## 题组 10：隔离级别与 MVCC（B4 Day 10，2026-11-18）

### Q1. 并发事务可能出现哪些数据异常？

**标准答案（判别口诀）：改已有行 → 不可重复读；增新行 → 幻读；未提交数据被读到 → 脏读；跨行谓词"检查再行动"组合不可能出现在任何串行顺序 → 序列化异常；读后改回写被覆盖 → 丢失更新。** 不可重复读 = 同一事务两次读同一行，中间别的事务 UPDATE 并提交；幻读 = 同一查询条件查两次，第二次多了/少了行（INSERT/DELETE 引起）；序列化异常经典例 = write skew（两人各自读"还有人在岗"各自请假，结果无人值班）。

### Q2. 隔离级别是什么？为什么不全用 SERIALIZABLE？

**标准答案：隔离级别 = 一个事务"对别人正在做或刚做的修改"可见程度的控制规则，本质是隔离强度 ↔ 并发吞吐的跷跷板。SQL 标准四级：READ UNCOMMITTED / READ COMMITTED / REPEATABLE READ / SERIALIZABLE，逐级累进防护。不用全 SERIALIZABLE 是因为冲突代价：PostgreSQL 的 SERIALIZABLE 是 SSI（乐观实现）——并发跑、提交时检测，构成序列化风险就杀一个事务报错重试，代价是冲突时报错率上升 + 应用必须做重试逻辑；锁-based 数据库则是加范围锁强制等待。**

### Q3. SQL 标准隔离级别防异常表

**标准答案：RC 起防脏读；RR 起防不可重复读（仍防不住幻读）；SERIALIZABLE 才全防。**

| 隔离级别 | 脏读 | 不可重复读 | 幻读 |
|---|---|---|---|
| READ UNCOMMITTED | ❌ | ❌ | ❌ |
| READ COMMITTED | ✅ | ❌ | ❌ |
| REPEATABLE READ | ✅ | ✅ | ❌ |
| SERIALIZABLE | ✅ | ✅ | ✅ |

### Q4. PostgreSQL 与标准表格的差异？

**标准答案：① PG 实际只有三级——READ UNCOMMITTED 名义存在、按 READ COMMITTED 运行（无脏读，任何级别都不可能脏读）。② PG 的 REPEATABLE READ 防得住幻读（整事务一个快照，别的事务新提交的行对快照不存在——与标准/MySQL 相反）；但防不住序列化异常。③ PG 的 SERIALIZABLE = SSI，唯一真正保证"并发结果等价于某种串行顺序"的级别。**

**PG 实际表格**：

| 隔离级别（PG） | 脏读 | 不可重复读 | 幻读 | 序列化异常 |
|---|---|---|---|---|
| READ COMMITTED | ✅ | ❌ | ❌ | ❌ |
| REPEATABLE READ | ✅ | ✅ | ✅ | ❌ |
| SERIALIZABLE | ✅ | ✅ | ✅ | ✅ |

追问方向：为什么快照防得住幻读却防不住序列化异常？

**追问标准答案：快照可见性的粒度是单行，管不住行与行之间的跨行谓词依赖。** write skew 中 A 删自己、B 删自己，两行无交叉、每行可见性都合法，但"至少 1 人在岗"不写在任何一行上——快照只回答"这行我能看见哪个版本"，回答不了"我做决定依据的整体前提是否还成立"。幻读只涉单行是否存在，单行可见性即可裁决；谓词级读写依赖需 SSI 额外追踪，RR 不做。

### Q5. 什么是 MVCC？

**标准答案：MVCC = 多版本并发控制——数据行的多个版本同时存在。写事务不原地覆盖旧行，而是创建新版本（每行带 xmin 创建事务 ID / xmax 终结事务 ID）；读事务按快照规则读对应版本。解决的核心问题 = 读写互斥：无 MVCC 靠读写锁互斥，MVCC 让读找旧版本、写建新版本，读不阻塞写、写不阻塞读。代价 = 死元组堆积靠 VACUUM 异步清理，长事务阻碍清理导致表膨胀。**

### Q6. PG 的 UPDATE 物理上做了什么？可见性怎么判断？

**标准答案（Postgres 版，注意与 InnoDB 区分）：UPDATE = 插入全新版本的行（新 tuple，xmin = 本事务 ID），旧版本原地不动、只是 xmax 被填上本事务 ID——不原地改、无 undo 链表（InnoDB 才是原地改 + undo 链 + ReadView）。读时用快照判断：版本的 xmin 对应事务对快照已提交 → 可见；进行中/已中止 → 不可见，找更早版本。RC 每条语句新快照，RR 事务首条语句建快照整事务复用——所以同一时刻不同会话读到不同值都是对的，取决于各自快照建立时刻别的事务是否已提交。**

易错提醒（本人踩过）：用 InnoDB 模型（trxID 原地更新 + min/max/trx-ids ReadView）答 PG 的题是错的。

### Q7. READ COMMITTED 对打：B 中途改并提交同一行，A 两次 SELECT 各看到几？

**标准答案：A 两次看到不同值（100 → 999），不可重复读在 RC 下合法。RC 的快照粒度是每条语句：每次 SELECT 建立全新快照，判断标准是"这条语句建快照那一刻别的事务提交了吗"。**

易错提醒（本人踩过）：用"事务开始时拿快照"（RR 规则）回答 RC 是典型错误。

### Q8. REPEATABLE READ 下同一对打，A 的 UPDATE 会发生什么？

**标准答案：SELECT 仍看到 100（事务级快照不受 B 提交影响）；UPDATE 报错 `could not serialize access due to concurrent update`（SQLSTATE 40001，可捕获重试），整个事务报废只能 ROLLBACK 重试——first-committer-wins（先提交者赢）。RR 防丢失更新的机制就是"用报错强制重试"：重试时建新快照看到 999，基于新值再改，B 的修改不被吞。对比：RC 下冲突的结果是"错的数据"（后写覆盖先写），RR 下冲突的结果是"报错"。**

---

## 题组 11：锁与死锁（B4 Day 11，2026-11-19/28）

### Q1. PostgreSQL 有哪些种类的锁？意向锁解决什么问题？

**标准答案：① 表级锁（8 种模式，常用两端 ACCESS SHARE 与 ACCESS EXCLUSIVE）；② 行级锁（FOR KEY SHARE < FOR SHARE < FOR NO KEY UPDATE < FOR UPDATE，同弱共存强排弱）；③ 页级锁（内部，无感知）；④ 咨询锁 advisory lock（应用自定义含义的逻辑锁，如防同用户并发下单）；⑤ 意向锁——PG 无独立意向锁对象，由表级 ROW SHARE/ROW EXCLUSIVE 扮演：持行锁的事务同时在表级立牌子"本表内有行锁"。意向锁解决的问题：没有它，DDL 加排他表锁前必须扫描全表检查行锁（O(表大小)且扫不准）；有它只需看表级牌子，O(1)。一句话：意向锁 = 行锁在表级立的告示牌，只挡更强的表锁，牌子之间互不冲突。**

### Q2. 什么时候拿行锁？持有到什么时候？

**标准答案：UPDATE/DELETE/INSERT 拿行锁（改主键/唯一键拿 FOR UPDATE，只改普通列拿 FOR NO KEY UPDATE）；普通 SELECT 不拿（读快照）；FOR UPDATE/FOR SHARE 等锁定读显式拿。锁持有到事务结束——COMMIT、ROLLBACK、连接断开都释放。匹配 0 行的 UPDATE 不加锁；PG 锁不住不存在的行、无间隙锁（"SELECT WHERE id=999 FOR UPDATE 占位防插入"不生效，靠唯一约束或 SERIALIZABLE）。**

### Q3. SELECT ... FOR UPDATE 是什么？和 FOR SHARE 的区别与场景？

**标准答案：PG 称"锁定读"：读该行最新已提交版本，同时加行级排他锁；行被别人锁着则等待（RC 下等待，RR 的 UPDATE 才是报错）。FOR UPDATE = 排他，同一行一人持有，挡一切写/锁；FOR SHARE = 共享，多事务可同时持有同一行，只挡写不挡彼此的读。场景：FOR UPDATE 用于读-改-写必须串行化——扣库存、账户扣款、状态机流转（查 status 再改防重复处理）；FOR SHARE 典型是 PG 内部外键检查。**

易错提醒（本人踩过）："当前读"是 InnoDB 术语，PG 里别说。

### Q4. RC 下 A 改一行未提交，B 也 UPDATE 同一行，B 会怎样？

**标准答案：B 不是"读到旧值"，而是整个 UPDATE 语句挂起等待（语句未执行，写需要行锁）。A ROLLBACK 后 B 拿到锁执行；A COMMIT 后 B 等待结束、重评估条件并执行——后写覆盖（RC）。RR 下 B 等待后发现快照早于 A 提交 → could not serialize 报错。完整模型：RC 写冲突 = 等待后覆盖；RR 写冲突 = 等待后报错（first-committer-wins）。**

### Q5. 什么是死锁？怎么产生？PG 怎么处理？

**标准答案：四条件（Coffman）同时满足成环——互斥、占有且等待、不可剥夺、循环等待。PG 是检测而非预防：锁冲突先等，超过 deadlock_timeout（默认 1s）运行死锁检测（锁等待关系找环），有环杀"代价最小"的事务——牺牲者收 ERROR: deadlock detected（40P01，可重试家族），另一个继续。报错 Detail 带完整等待链，是排查死锁的全部线索。**

### Q6. 工程上如何避免死锁？

**标准答案（六条，对应四要素）：① 固定加锁顺序（打破循环等待，最核心）——所有事务按相同顺序（主键升序）申请多行锁，后到者在入口就被挡且手中无锁，等待链单向不成环；约定要与索引配套。② 一次锁完——IN (...) ORDER BY id FOR UPDATE 一把锁全。③ 缩短事务——事务内只做 DB 操作，HTTP/计算挪到事务外。④ 热点打散——计数器/库存分 N 桶（写入随机落桶、读取 SUM；适用"大数可拆小数相加"的计数类，不适用账务）。⑤ lock_timeout 兜底防雪崩。⑥ 捕获 40P01/40001 自动重试——死锁无法归零，降级为可重试错误。**

### Q7. 线上"接口全卡、CPU 不高、请求全超时"怎么排查？

**标准答案：先排除死锁（死锁是秒级报错，不会持续全卡）。典型真凶是长事务持锁不放（常是 idle in transaction）：所有写排队 → 连接池耗尽 → 全接口超时；CPU 低因为大家都在等。排查：① pg_stat_activity WHERE state<>'idle' ORDER BY xact_age DESC——找 idle in transaction 且年龄巨大的元凶 + 一堆 active+wait_event_type='Lock' 的排队者；② pg_locks WHERE NOT granted——谁没拿到锁（pg_locks 无 query 列，文本回 pg_stat_activity 按 pid 对；等锁对象常是 transactionid——等的是"事务结束"而非行）；③ 处置 pg_terminate_backend(元凶pid)。**

金句：CPU 低 + 全卡 = 找持锁不放的老人，不是找死锁；死锁是快速报错，等待堆积是慢性窒息。

---

## 题组 12：并发控制方案选型（B4 Day 12，2026-11-28/30）

### Q1. 悲观锁 vs 乐观锁核心区别？

**标准答案：悲观锁"先取锁再操作"，乐观锁"不加锁，提交时验证"。悲观锁 = 读时 SELECT...FOR UPDATE 真实锁住行（数据库锁管理器执行，阻塞别人），冲突时后来者等待；乐观锁 = version 列提交时验证（UPDATE ... WHERE id=? AND version=读到的，匹配 0 行 = 冲突），应用层重试或 409，数据库零感知、不阻塞任何人。选型：冲突率高/失败代价大（扣库存、扣款）→ 悲观；读多写少（编辑资料、文档协作）→ 乐观。悲观锁买"确定性"付"并发度+死锁治理"；乐观锁买"无锁轻量"付"冲突重试"尾部成本。**

### Q2/Q3. 两锁的标准实现与失败路径？

**标准答案（乐观锁）**：`ALTER TABLE t ADD version int NOT NULL DEFAULT 1;` → 普通读出版本 → `UPDATE t SET ..., version = version + 1 WHERE id = ? AND version = 读到的` → 检查 affected rows：=1 成功；=0 冲突——**不是报错，是语句成功执行影响 0 行**——先重读最新版再重试（有限次数带退避）或返回 409 由用户决策，绝不无限重试；不用时间戳代替版本号。
**标准答案（悲观锁）**：`BEGIN; SELECT ... FOR UPDATE; 应用层计算; UPDATE; COMMIT;`（同事务同连接）。优点：重试归零、检查-行动全程受保护（version 护单行护不住谓词）、结果确定。代价：死锁风险、阻塞吞吐、锁不住不存在的行、连接占用。

### Q4. ON CONFLICT 两种模式？EXCLUDED 是什么？并发插同键会怎样？

**标准答案：DO NOTHING = 撞唯一约束则跳过不报错，影响 0 行，靠 affected rows 区分"插入/已存在"（幂等开关）；DO UPDATE = upsert，冲突则更新已有行，EXCLUDED 指代"你原本想插入那行"的虚拟值——冲突时插入并未发生，EXCLUDED 只是 VALUES 的传送带，真正写库的只有 UPDATE。并发插同键：先到拿锁插入，后到挂起等待先到事务裁决（transactionid 锁）——先到提交则后到走冲突分支（NOTHING → 0 行 / UPDATE → 以后到者 SET 字段为准），先到回滚则后到补位成功，全程不报错。注意：ON CONFLICT 是 INSERT 专属，UPDATE 撞唯一约束只能报错（23514）。**

### Q5. 选型信号词（面试速判）

**标准答案：① "同一记录反复写入/上报/任务重试" → ON CONFLICT upsert（天然幂等、无失败路径、一条 SQL，比乐观锁省去版本列+失败路径）；② "多人同时改同一行、后写须防覆盖" → 乐观锁（低并发）或悲观锁；③ "检查-行动、超卖零容忍、失败代价大" → 悲观锁 FOR UPDATE；④ 纯累加（计数器）→ 原子自增 `SET c = c + 1`，一条语句隐式行锁、读算写原子，绝不拆成应用层 read-modify-write（拆开后两请求同读旧值各写回，无声丢更新、计数偏低、无报错无日志）。**

### Q6. 收藏接口并发方案（M3 验收级）

**标准答案（三层防护）**：① 约束地基：明细表 PK/UNIQUE（如 collection_item PK (collection_id, resource_id)）；② 写入时序：单事务单连接——`INSERT ... ON CONFLICT DO NOTHING` → 应用层检查 affected rows（=1 才执行后续写，=0 跳过）→ COMMIT；③ 异常路径：重试/双击 → ON CONFLICT 命中 0 行跳过；并发同键 → 后到等先到裁决不报错；语句报错 → 整体回滚无半截；40P01/40001 → 被杀后整体重跑无重复；FK 不存在 → 23503。验收一句话：重试 N 次、双击、被杀重跑，效果恒等于成功执行恰好一次。**

**工程要点（Node/pg）**：`pool.connect()` 独占一条连接跑完事务（禁用 pool.query 逐条随机连接）；`res.rowCount` 为门控信号；catch 中必 ROLLBACK 再 release；40P01/40001 可重试，23503/23505 属业务校验。

---

## 题组 13：数据库迁移管理（B5 Day 14，2026-12-01）

### Q1. 什么是数据库迁移？为什么不能 auto-sync？

**标准答案：迁移 = 数据库结构变更的版本化、可审计、可重放的脚本序列（git 之于代码）；当前结构 = 初始结构 + 按序执行的全部迁移。直接改库/auto-sync 五条危害：不可审计、环境漂移（"我本地好的"之源）、不可回滚、破坏性变更无评审悄悄执行（启动时 DROP COLUMN 蒸发数据）、协作灾难。auto-sync 把代码模型当唯一真相，数据库实际结构成了影子。老数据过渡恰是迁移的核心职责（加列带默认值/回填），不是危害。**

### Q2/Q3. 迁移文件结构与事务边界？

**标准答案：文件名 = 版本号前缀 + 描述（0002_add_note_to_exp_account.sql，禁 update.sql）；一迁移一逻辑变更；UP/DOWN 成对（DOWN 注释化，整文件执行不"加完又删"）；已应用文件永不修改（错了写新迁移修正）；文件头声明日期与依赖；schema_migrations 版本记录表是唯一事实来源。PostgreSQL 招牌：DDL 可回滚（BEGIN; ALTER TABLE...; ROLLBACK 干干净净，与 MySQL 隐式提交相反）——迁移默认整体包事务，中途失败不留烂摊子。例外：CREATE INDEX CONCURRENTLY 不能放事务块；CREATE/DROP DATABASE、VACUUM 等数据库级操作。**

### Q4. 代码部署与迁移的顺序？

**标准答案：加列 = 先迁移后发代码（新代码用到不存在的列全线报错；加列须可空或带默认值，老代码无感知）；删列 = 先发代码后迁移（老代码还在读写被删的列会报错）。判据：部署期间新旧代码并存，结构变更要让"兼容旧代码"的版本先到位——加是先扩后用，删是先用后缩。删列前确认无任何代码写它（代码搜索 + 查询日志），有价值数据先归档。**

易错提醒（本人踩过）：直觉答成"先发代码再迁移"是反的。

### Q5. 破坏性变更与改名流程？

**标准答案：破坏性变更 = 让现有代码或数据依赖失效的变更（删列/删表、改名列、改类型、无默认值加 NOT NULL、改约束语义）。改名四步（扩-迁-缩）：① 加新列 → ② 回填存量 + 代码双写两列 → ③ 验证查询日志再无旧列 → ④ 删旧列（先清依赖的索引/视图）。加 NOT NULL 特例：CHECK NOT VALID → 回填 → VALIDATE CONSTRAINT。金句：任何一步都不允许先删后补。**

### Q6. Schema 迁移 vs 数据迁移？

**标准答案：schema 改结构（随部署执行，秒级~分钟级），数据迁移改数据（常在部署后独立跑，小时级，潜伏性强）。主项目实例：M2 加 share_link 表 vs M5 存量文档补 Embedding（后台批任务形态：分批按主键区间、幂等可重跑、先 COUNT 估规模）。数据迁移三纪律：分批、幂等、先估算。**

### Q7. 大表加索引的正确姿势？

**标准答案：CREATE INDEX CONCURRENTLY——不锁表（全程 SHARE UPDATE EXCLUSIVE，读写照常，代价是慢数倍、多趟扫描）；不能放事务块；中断留 INVALID 索引（DROP 后重跑）。流程：确认无长事务 → CONCURRENTLY → 验 pg_index.indisvalid → EXPLAIN 回归。低峰期只是加分项，不解决锁的本质问题。**

---

## 题组 14：连接池（B5 Day 15，2026-12-01/02）

### Q1. 为什么需要连接池？

**标准答案：连接是重资源（TCP 握手 + 认证 + fork backend 进程，每连接几 MB），且 max_connections 是硬上限（默认 100）——第 101 个连接直接 `FATAL: sorry, too many clients already`，不是慢是失败。池把 N 个应用请求复用到 max 个连接上，超出的请求在池内排队（延迟上升而非失败），数据库永远只见 ≤ pool.max。判别：等连接 = 还没进门（库侧无 backend）；等锁 = 门已进、资源全占（更危险）。**

### Q2. 池大小 max 怎么定？

**标准答案：Little 定律——并发连接数 = 峰值 QPS × 单请求持有连接时长（秒）。注意是"持有连接时长"非接口响应时长。M3 实例：100 QPS × 0.04 s = 4，buffer 2~4 倍 → 10~20。反向约束：连接 ≈ CPU 核数 2~4 倍后收益拐点（上下文切换、缓存失效）；多实例乘法（3 实例 × 20 = 库见 60）；过量 buffer 反损性能。**

### Q3. 超时分层与"应用超时 ≠ 语句停止"

**标准答案：两侧——应用侧（connectionTimeoutMillis 池等连接、socket/HTTP 超时）与库侧三 GUC（statement_timeout / lock_timeout / idle_in_transaction_session_timeout）。生效规则 = 阈值最小者先触发；惯例库侧配小（先杀语句释放资源）、应用配大（兜底）。焊死坑：应用超时报错 ≠ 语句没执行——用户 3 秒收到 500，UPDATE 可能 10 秒后照样执行完，副作用不可预期；收尾 = 库侧超时 + 幂等/对账。原话库新增 55P03 canceling statement due to lock timeout。**

### Q4. 事务与连接：为什么 pool.query() 做不了事务？

**标准答案：pool.query() = 借→执行一条→立刻还，每次独立取连接。BEGIN 落 A、INSERT 落 B 自动提交、COMMIT 落 D 报"no transaction in progress"——事务原子性当场死亡，且 node-pg 默认吞 WARNING，线上日志看起来完全正常（毒药无色无味）；BEGIN 所在连接还留孤儿事务在池里，下一个拿到它的人白捡事务。**事务是连接的属性，不是应用的属性**——正确姿势：pool.connect() 借专属 client，语句全打其上，catch ROLLBACK、finally release。计数器：checkout/release 搬的是空闲/占用状态不是连接生死（复用 total 不变，池空且未达 max 才新建；归还后 total 不变，超 idleTimeoutMillis 才修剪）。**

### Q5. 连接泄漏与排查三板斧

**标准答案：泄漏 = connect() 后未 release（常见根源 = 错误路径跳过 finally），连接永久借出且常带未结束事务。现象：接口越来越慢直至全超时，CPU 不高（不是算不过来，是堵在等连接）。三板斧（背熟）：① `SELECT state, count(*) FROM pg_stat_activity GROUP BY state`——idle in transaction 只涨不落 = 指纹；② 定位看 pid / xact_age / query / application_name / client_addr；③ 止血 `pg_terminate_backend(pid)`。cancel 不破坏原子性（语句级安全回退）但 idle in transaction 无语句可取消，无目标可打——cancel 管"语句跑太久"，terminate 管"连接占着不走"。安全网：idle_in_transaction_session_timeout。**

### Q6. idle vs idle in transaction

**标准答案：idle = 会话开着、无事务、无执行（只占座位：进程+内存，不占锁不占快照，不挡任何人）；idle in transaction = 事务开着但当前无语句——占座位 + 攥公章 + 锁保险柜：①行锁不放，别人改同行排队；②快照不放（RR），死元组无法清理，表膨胀 VACUUM 失效；③连接同样占。**

### Q7. 锁竞争 vs 池耗尽判别

**标准答案：表象几乎一样（请求挂起/超时），区别在等待位置。锁等待 = 库里有活人喊疼：state=active 且 wait_event_type='Lock'，`SELECT pid, pg_blocking_pids(pid), query FROM pg_stat_activity WHERE cardinality(pg_blocking_pids(pid))>0` 拉阻塞链；池耗尽 = 库外一堆人没挤进来（应用侧 waitingCount 涨、active 很少），库里坐满闲人（idle/idle in transaction 一堆、连接被占光），排队的请求在 pg_stat_activity 里找不到（没连上库）。**

### Q8. 事务代码模板（M3 收藏接口验收级）

**标准答案：**
```js
const client = await pool.connect();
try {
  await client.query('BEGIN');
  const res = await client.query(
    'INSERT INTO collection_item (collection_id, resource_id, created_at) VALUES ($1, $2, now()) ON CONFLICT (collection_id, resource_id) DO NOTHING',
    [collectionId, resourceId]);
  if (res.rowCount === 1) {   // 真新增才计数，幂等门控
    await client.query(
      'UPDATE resource SET favorite_count = favorite_count + 1 WHERE id = $1',
      [resourceId]);
  }
  await client.query('COMMIT');
} catch (e) {
  await client.query('ROLLBACK');
  throw e;
} finally {
  client.release();
}
```
**红线：用户输入进 SQL 只能参数化（$n+值数组），永不拼接；幂等 = affected rows 把关，ON CONFLICT 只管 INSERT，不管后续副作用。**

---

## 题组 15：备份恢复与最小权限（B5 Day 16，2026-12-02）

### Q1. 逻辑备份 vs 物理备份？pg_dump 属于哪种？PITR 为什么只有物理备份能做？

**标准答案：逻辑备份 = SQL 文本产物（pg_dump），物理备份 = 数据文件拷贝 + WAL 归档（pg_basebackup）。对比：产物形态 / 粒度（逻辑可单表，物理整集群）/ 可移植（逻辑跨版本跨平台）/ 速度（大库物理快）。PITR 两部件：基础备份 = 时刻 T 的完整快照（在线不停机，检查点保证一致性）+ WAL 归档 = T 之后每条变更的连续流水（WAL 即"重做日志"，先写日志后改数据页）→ 重放到任意时间点。pg_dump 只有时刻快照没有日志 → 恢复终点永远停在 dump 那一刻。**

### Q2. dump 文件的本质？与迁移文件的关系？

**标准答案：dump = 纯文本 SQL（CREATE/ALTER/INDEX/COPY），可 psql 重放；数据是"时刻"非时间段（pg_dump 内开 RR 事务拿一致性快照，导出期间他人提交不混入——MVCC 上岗）。与迁移：一个 dump ≈ 全部迁移合并 + 时刻数据。两点不同：①内容（dump = 全量结构+数据；迁移 = 结构演进历史，无数据）；②职责（dump 备份工具捞整库；迁移演进工具做受控结构变更）。金句：迁移不是备份，不存历史数据——"恢复某时间段"是物理备份 + WAL 独有。**

### Q3. 常用命令与格式判别

**标准答案：`pg_dump -U postgres -Fc -f sandbox.dump sandbox`（全库自定义格式）；`-t 表名`（单表）；`--schema-only`/`-s`（只要结构）；`--data-only`/`-a`（只要数据）。两格式家族：psql 吃 SQL 文本、pg_restore 吃 -Fc 二进制——判别：`head -c 5` 看魔数 **PGDMP**（惯例口诀：.dump 找 restore、.sql 找 psql）。记忆锚点：pg_dump 落点是文件（-f），pg_restore 落点是库（-d）；pg_dump 位置参数 = 源库名，pg_restore 位置参数 = dump 文件。选择性恢复：`pg_restore -t 表名 -d 目标库 file.dump`。参数名不猜（易错：--only-schema/--only-data 均不存在）。**

### Q4. 怎么验证备份？为什么说备份不演练 = 没备份？

**标准答案：监控"成功"绿灯只 = pg_dump 退出码 0、文件生成了；不证明没损坏/备份的是对的库/恢复得动/有人记得命令。三层验证：①每次备份自动冒烟（restore 临时库 → 关键表 count 比对 → 删库 → 失败告警，进 backup.sh）；②定期全量演练（行数比对 + spot-check + 应用连库 + 计时 RTO）；③文件健康监控（大小突变、保留期、异地副本）。3-2-1：≥3 副本、≥2 介质、≥1 异地。演练目标硬性要求：独立环境、和生产零共享——打生产 = pg_restore 先 DROP 重建同名对象覆盖生产；纪律物理保障 = 演练账号无生产 CONNECT 权限。**

### Q5. 全新环境重建：迁移与备份怎么接力？

**标准答案：结构的唯一真相 = 迁移；旧 dump 的唯一价值 = 数据。模式 A（规范）：空库跑全部迁移 → 旧 dump 恢复临时库 → 数据迁移脚本搬运（分批/幂等/先估算）。模式 B（老库升级）：pg_restore 全量（v20 结构+数据）→ 补跑 0021→0030 迁移 → **登记 0001~0020 已应用**（漏了 = 迁移工具重放，首条 CREATE TABLE 撞 42P07 relation already exists，整体中止）。**

### Q6. 最小权限原则与双账号制

**标准答案：超户直连三风险：①注入当量无上限（DROP/TRUNCATE 可执行）；②应用被攻破横向裸奔（所有库 + pg_authid）；③失误无缓冲带。层级：database → schema → table → column；USAGE ON SCHEMA = 引用对象的通行证（表级授权的前置，光表权限无 USAGE 也用不了）。最小权限集：CREATE ROLE m3_app LOGIN PASSWORD '...' NOSUPERUSER NOCREATEDB NOCREATEROLE；GRANT CONNECT ON DATABASE；GRANT USAGE ON SCHEMA public；按表逐授（"user" SELECT；collection_item SELECT,INSERT；resource SELECT,UPDATE）；零 DDL。越权亲验 42501 permission denied。双账号制：m3_migrate（DDL，CI/CD 持有，仅部署）vs m3_app（三层最小权限，应用服务器持有）——凭据物理分离，爆炸半径分层。**

### Q7. backup.sh 三防线（工程实录，2026-12-02 三连 bug 案）

**标准答案：①非交互认证：.pgpass / PGPASSWORD——脚本禁止弹"口令:"（cron 无人输入永久挂起，监控还显示运行中）；②产物校验：非空 + PGDMP 魔数——实测 Windows 原生 pg_dump 的 `-f -` 在 Git Bash 重定向下吐 0 字节文件且 exit=0，"exit=0 的假成功"被产物校验当场拦下（PGPASSFILE 注意：Git Bash 的 $HOME 路径原生二进制可读，Windows 默认位置是 %APPDATA%\postgresql\pgpass.conf）；③恢复冒烟：临时库 + 行数比对 + trap 兜底清理。 set -euo pipefail + 校验失败 exit 1 让监控感知。**

---

## 薄弱项回测清单（滚动复习用）

| # | 薄弱项 | 来源 | 状态 |
|---|--------|------|------|
| 1 | ~~Postgres 无脏读 + 为什么~~ | Day 9 → Day 10 实验 3 | ✅ 已销项（11-18） |
| 2 | ~~回滚不擦数据 / VACUUM 机制~~ | Day 9 → Day 10 Q6 | ✅ 已销项（11-18） |
| 3 | ~~MVCC 机制按 PG 表述复述~~ | Day 13 回潮遗忘 → Day 14 抽查通过 → Day 21 压力抽查通过（xmin/xmax + 快照可见性完整） | ✅ 已销项（12-04） |
| 4 | ~~长事务五大危害~~ | Day 9 → Day 11 实验 3 | ✅ 已销项（11-28） |
| 5 | ~~事务 ≠ 幂等三层防护~~ | Day 9 → Day 12 实验 3 | ✅ 已销项（11-30） |
| 6 | ~~RC/RR 写冲突行为模型~~ | Day 11 Q4 → Day 13 半对 → Day 15 抽查通过 → Day 21 压力抽查通过（RC 等+重估 / RR 不等+报错，含提交回滚两结局） | ✅ 已销项（12-04） |
| 7 | ~~死锁 vs 锁等待堆积判别~~ | Day 11 Q8 → Day 12 现场印证 | ✅ 已销项（11-30） |
| 8 | ~~SSI 与锁实现 SERIALIZABLE 区别~~ | Day 10 → Day 13 两轮未过 → Day 18 抽测通过（字母未再滑成 SSL） | ✅ 已销项（12-03） |
| 9 | ~~UPDATE 匹配 0 行不是错误~~ | 三踩 → Day 13 通过 | ✅ 已销项（11-30） |
| 10 | ~~选型信号词~~ | Day 12 → Day 13 通过 | ✅ 已销项（11-30） |
| 11 | ~~SAVEPOINT 局部回滚~~ | Day 13 模拟面试回潮 → Day 18 抽测通过（ROLLBACK TO 后事务仍开着，需 COMMIT/ROLLBACK 收尾） | ✅ 已销项（12-03） |
| 12 | ~~死锁排查动作（等待链→模式分析）~~ | Day 13 盲区 → Day 18 未过（"随机 kill"）→ Day 21 重考通过（杀代价最小者 + 先验尸后预防，序列完整） | ✅ 已销项（12-04） |
| 13 | ~~条件原子自增守总量（抢券模式）~~ | Day 13 模拟面试补全 → Day 18 抽测通过（UPDATE 条件自减 + INSERT ON CONFLICT，完整写对） | ✅ 已销项（12-03） |
| 14 | ~~部署/迁移顺序（加列先迁后发、删列先发后删）~~ | Day 14 Q4 颠倒 → Day 15 通过 → Day 16 二刷通过 | ✅ 已销项（12-02） |
| 15 | 锁竞争 vs 池耗尽判别（等待位置：库内/库外） | Day 15 Q7 首答错 → Day 16 通过 → Day 21 半对：判定对，但"idle in transaction 多 = 池耗尽"机制错误 | ⏳ 模块 C 继续抽查 |
| 16 | ~~超时分层 + "应用超时 ≠ 语句停止"~~ | Day 15 Q3 首轮概念乱 → Day 18 抽测通过（请求超时/池等待超时/lock_timeout 三层齐） | ✅ 已销项（12-03） |
| 17 | ~~备份/迁移接力（模式 A/B + 登记已应用版本）~~ | Day 16 Q5 近盲区 → Day 18 抽测通过（全量恢复到 v20 + 补跑 21–30 + 登记已应用） | ✅ 已销项（12-03） |

回测规则：模块 C 期间每周抽查 #15（唯一残余：池耗尽判别机制——等待发生在应用侧、pg_stat_activity 查无此查询、池 waiting 计数高）。**复测记录**：12-04 面9 答对（销项机会）→ 12-05 C2-Q8 二次未销（把 idle in transaction 当判别信号——它是诱因非判别；判别=等待位置：库内 wait_event_type='Lock' / 库外 waiting>0 且 pg 查无此查询）→ 12-07 缓考第三次复测通过（双向判别 + 诱因/配置双侧处置）✅ **已销项（12-07）——17 项薄弱项全部清零**。SQL 注入红线（Day 15 Q8 首交暴露）与"命令参数不猜"（Day 16 惯性）为评审红线，不入滚动池。
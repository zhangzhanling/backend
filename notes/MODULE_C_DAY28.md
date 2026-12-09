# 模块 C3 · Day 28：工程结构——C-S-R 分层

## 今日安排

- 主线：为什么分层、三层各管什么、请求怎么穿过三层、分层的判据
- 框架：Express（已定）

---

## Q1：一个路由打天下，问题在哪

**题目**：看这个 Express 路由，业务是"收藏一个资源"：

```js
app.post('/collections/:id/resources', async (req, res) => {
  const { id } = req.params;
  const { resourceId } = req.body;
  const userId = req.headers['x-user-id'];
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const r = await client.query('SELECT balance FROM account WHERE user_id = $1', [userId]);
    if (r.rows[0].balance < 10) {
      res.status(402).json({ error: '余额不足' });
      return;
    }
    await client.query('UPDATE account SET balance = balance - 10 WHERE user_id = $1', [userId]);
    await client.query(
      'INSERT INTO collection_item (collection_id, resource_id) VALUES ($1, $2)',
      [id, resourceId]
    );
    await client.query('COMMIT');
    res.status(201).json({ ok: true });
  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});
```

不写代码，只答三个问题：
1. 这段代码里**混了几种职责**？（报类别名）
2. 如果"扣费"这个动作还有**第二个入口**（比如批量收藏接口也要扣费），这段代码会发生什么？
3. 如果 PM 说"收藏不再扣费了"，你要动这段代码的哪里——改的范围有多大？

**学员答**：待交。

**学员首答**：①三类职责✅ ②"单独写个批量接口"❌（答非所问：真实后果=扣费逻辑被复制，同一规则多个真相源，改一处漏一处）③"把扣费去掉"⚠️（轻飘：规则无单一归属→改规则=全仓库考古，改动范围不可控）
**复答**：✅（复制的危害=业务改需改多处；无单一归属=规则散落各处）

**标准答案（为什么分层）**：
- 一个 handler 混三层职责；第二入口→复制扣费逻辑→同一规则多个真相源；
- 改规则（不扣费了）→散落的 SQL 序列里动刀+全仓库考古→改动范围不可控。
- 理想：PM 一句话只触发一个动作——改业务层那一个函数。

## Q2：C-S-R 三层各自管什么 + 依赖方向

**学员答**：知识盲区。

**标准答案**：
- **Controller（控制层）**：HTTP 的翻译官。接 req（取参数、验格式）、调 Service、把结果包成 res（状态码、JSON）。**不写业务、不碰 SQL**。
- **Service（业务层）**：业务规则的住所。扣费三行 SQL 拆的是"查余额→判断→扣款"这套**规则**，规则本体住这里（函数如 `charge(userId, amount)`）；事务边界也在这里开（BEGIN/COMMIT）。
- **Repository（数据层）**：SQL 的住所。只做"对一张表的增删改查"薄函数（`getBalance()`、`insertItem()`），**不知道业务、不知道 HTTP**。
- **请求流向**：req → Controller → Service → Repository → DB，原路返回。
- **依赖方向（重点）**：只允许上层调下层——Controller 可 import Service，Service 可 import Repository；**反向禁止**：Repository 不许 import Service/Controller（不知道业务），Service 不许碰 req/res（不知道 HTTP）。
- **为什么**：每层只依赖下一层的**接口形状**，改下层实现不动上层；反向依赖会让 SQL 里长出业务、业务里长出 HTTP——Q1 的混乱复活。

**学员复答**：①✅（规则本体与事务边界都在业务层）。②首答"依赖乱传难以维护"❌（结论非机制）→ 补：反向依赖放大改动半径（Repository 引业务→换表被迫改业务）→ 学员再答"控制层跟着改"❌（方向反）→ 补：Service 摸 req/res 的三恶果（CLI/定时任务入口进不来只能复制、单测为 HTTP 打工、换框架重写业务）→ 复答 ✅（因为它们没有 req/res，只能复制）。
**焊点**：业务规则的生命周期比传输协议长，HTTP 只是入口之一；Service 只收普通参数、返回普通值。
**状态**：✅ 通过。

## Q3：动手拆三层（labs/module-c3/day28/）

**首交 ❌**：交来无关的 User(name,age) Prisma CRUD 模板（答非所问，"抄旧答案"惯性二次发作，已记档）＋controller 重复声明崩溃＋Service 架空 Repository 直连 DB＋两层各 new 一个 PrismaClient（两个连接池）。
**重交 ⚠️**：对题且结构对，但 6 bug（Prisma 残留崩溃/getClient 不存在/pg 无 .transaction 方法/resource_id 未声明/错误被吞返回 201/规则藏进 SQL 的 >10 条件）。
**终版 ✅**：验收四条全过（Service 无 req/res、Repository 无业务判断、事务在 Service、Controller 无 SQL）；实测三用例通过（正常收藏 201/余额不足 402/重复收藏幂等）。
**教师补件**：db.js（唯一 pg.Pool 最外层创建下传）；service 补 client.release()（学员初版漏了，连接泄漏）。

## Q4：实测抓出的业务缺陷（重复收藏扣两次费）

缺陷在 Service 编排顺序：先扣费后插入，ON CONFLICT 幂等了插入但扣费已执行（实测 id=1 余额 150→130、收藏记录仅 1 条）。
**学员答（提示后）**：① 思路 B 靠 rowCount 判定真插入/重复 ② 思路 A 在 RC 同事务内安全：后一事务等前一事务结束（锁等待）。✅
**焊点**：幂等判定下沉给唯一约束，Service 只读 rowCount——与 M 阶段"唯一约束兜底并发"同一哲学。
**状态**：✅ Day 28 完成。

## Q4 修复落地（教师代写 + 回归验证）

思路 B 落码：insertItem 返回 rowCount（1=真插入/0=重复）；Service 改为**先插入后扣费**，rowCount=0 时直接返回已收藏不扣钱。
回归实测：正常收藏扣 10（150→140）✅；重复收藏 no charge、余额不变 ✅；402 路径不变 ✅；收藏记录 1 条 ✅。

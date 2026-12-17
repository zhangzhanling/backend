# 模块 D · Day 09（D2 第 2 天）：JWT 篡改攻击实验 + 双令牌卡 1

## 一、理论抽查（题组 7 毕业 + 题组 8 卡 1 提前发放）

| 题 | 判定 | 纠偏/补强 |
|----|------|-----------|
| 题组 7 卡 2：验签完整过程 | ⚠️→✅ | 补步骤③算法白名单、步骤④查 exp/iss/aud；"下次登录"用词纠正为"下次请求业务接口" |
| 题组 7 卡 3：撤销性 vs 扩展性轴 | ✅ | 场景表述精准化：Session 的理由是"强会话控制"（踢人/封号/权限秒级收回），不是"小项目" |
| 题组 8 卡 1：refresh 为何必须有服务端记录 | ✅ | 补一层：refresh 长寿必须可吊销，access 靠短命兜底所以可无状态 |
| 追问：Redis 能否解决 Session 服务端状态 | 已讲解 | Redis 解决扩展性（多副本共享），不消灭状态本身：每请求一次往返、存储成本、新单点、运维面。换来秒级撤销和大状态能力 |
| 追问：JWT 谁验签/从哪来/怎么比对 | 已讲解 | 只有持密钥方验签；登录认证通过后签发；同密钥同算法重算比对，不存副本=无状态 |

**题组 7 毕业。题组 8 卡 1（双令牌）已学已测。**

## 二、Day 9 P0 实验：JWT 篡改攻击（攻击→防护闭环）

**脚手架**：`labs/module-d/day09/`（独立工程，端口 3100，教练已自验通过后交付）

- `src/auth.ts`：验签四步落地——拆三段 / 算法白名单 / 重算签名比对 / 查 exp
- `src/server.ts`：`POST /api/auth/login`（题组 6 统一话术：用户不存在与密码错误同路径 401 AUTH_INVALID_CREDENTIALS）+ `GET /api/auth/me`（受保护）
- `scripts/attack.ts`：攻击三连

**攻击结果**（学员实测 + 教练复验）：

| 攻击 | 手法 | 结果 |
|------|------|------|
| 基线 | 合法登录 alice，带 token 访问 | 200 ✅ |
| 攻击 1 | payload 改 sub 1→2（bob），旧签名拼回 | 401 TOKEN_INVALID ✅ |
| 攻击 1b | payload 篡改 + 签名段瞎编 | 401 TOKEN_INVALID ✅ |
| 攻击 2 | alg:none，删签名 | 401 TOKEN_INVALID ✅ |
| 附加演示 | payload Base64 明文解码 | `{"sub":1,"email":"alice@example.com",...}` 全员可读——JWT 不保密 |

**Q2 深挖（删白名单复测）**：删掉 `algorithms: ["HS256"]` 后攻击 2 仍 401。原因：jsonwebtoken v9 不按 header 声明验签——不传 algorithms 时按密钥类型推导允许集（字符串密钥仅 HMAC 族），且空签名段一律抛 `jwt signature is required`。教训：①库的默认是库的行为，白名单是显式防线，不能外包给依赖版本；②v8 及以前的老版本按 header alg 验 → alg:none 放行，是 jwt 库历史上最著名的 CVE 之一。白名单写在验签之前是事故换来的顺序。

**Q3 结论（学员自答通过）**：三个攻击**没有一个**能让 role:"user"→"admin" 生效——防线在"读 payload 之前"，对 user_id/role/exp 的任何非授权修改一视同仁。若先读 role 再验签、或密钥泄露，防线即破。

## 三、状态

- 待沉淀：题组 6/7/8卡1 正式入库 INTERVIEW_QUESTIONS.md
- Day 10 预告：题组 8 剩余卡（JWT 撤销三法 / 登出语义）+ 过期 token 重放 + 旧 refresh 重放实验 + 注册/登录/登出/刷新四接口落地
- 今晚作业（常规）：凭记忆重答三题 + 更新 BACKEND_PROGRESS.md + 题组 1/2 各抽一题自测

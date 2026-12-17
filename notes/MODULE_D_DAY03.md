# 模块 D · Day 03：应用环节（zod 校验代码评审）+ 题组 3「分页、过滤与排序」+ 分页/排序实验

## 今日安排

- 应用环节：resource（product）创建/更新接口接 zod——独立 TS 工程 labs/module-d/day03/
- 主线：题组 3 六题（Q1–Q6）
- 实验：D3-A OFFSET vs Keyset 计时 + 盲注亲验（sandbox.t_bm 10 万行）；D3-B 排序白名单攻防

---

## 应用环节评审（day03 工程）

**验收行为三测全绿**：未知字段 isAdmin → 422 unrecognized_keys；price 传字符串 → 422 严格拒绝；响应无 internal_cost。typecheck 通过。

**结构亮点**：分层干净（routes/middleware/schemas/services/repositories/serializers）；pickWhitelist 写库白名单 + internal_cost 服务端生成；create/update schema 分开 + 更新至少一字段 .refine()；自定义错误文案解释"为什么拒绝"；SyntaxError→400 专门分支（语法层归 400，契约分层一致）。

**评审三问题**（登记 Day 4）：
1. **错误格式偏离 API_SPEC 契约**（{status,message,details} vs {error:{code,message,details,requestId}}）——学员自述原因是"忘了"。教学点：契约不能只活在 markdown，必须成为代码唯一出口 + 测试钉死。**Day 4 第一项改造**。
2. path 参数未校验：Number("abc")→NaN→404"商品#NaN"。应 z.coerce.number().int().positive() 配 validateParams。
3. list 裸数组——契约是 {data:{items,nextCursor}}，Day 3 实验后待改造为 Keyset。

## 题组 3 成绩

- Q1 OFFSET 两病 ⚠️→✅（病二盲区：插入→重复/删除→漏；**教师纠正自己上轮"插入挤掉"的不准确说法**）
- Q2 Keyset 原理 ✅（教师示范学员复述："OFFSET 数位置，Keyset 记数值"）
- Q3 局限与选型 ✅（跳页/稳定唯一键/不透明；"喂人翻的用 Keyset，给人跳的用 OFFSET"）
- Q4 cursor 安全 ⚠️→✅（id=0 拖库面纠出；HMAC 原理：带密钥哈希/完整性非机密性/timingSafeEqual）
- Q5 排序白名单 ⚠️→✅（题眼"值可参数化、标识符不可"；白名单三理由）
- Q6 filter/search + 多条件 ✅（教师示范学员复述）

## 实验记录

**D3-A（paging-lab.sql，学员实测）**：OFFSET 第 1 页 0.153ms/hit3 → 第 5000 页 16.162ms/hit816（约 105 倍/272 倍）；Keyset 第 5000 页 0.026ms/hit3。学员结论：Keyset 按值定位起跑线不数前导行，成本与深度无关；hit=816 是"数+丢 10 万行"的物证。盲注推理（返回 id 最小 → CASE 条件为真）由教师示范、学员复述完成。

**D3-B（排序白名单攻防）**：
- 过程实录：空库攻击（[]）→ 种子 5 商品 → 一次 500（服务重启间隙）→ **白名单改完未生效的误打误撞成了不设防版攻击的实证**：sort=internal_cost 返回 price 序（成本序与价格序同构），响应无 internal_cost 字段但顺序泄露相对大小——**排序侧信道**亲见；
- 修复后（whitelist 上线 + 重打种子）：同攻击返回 id 序，侧信道关闭。完整"攻击→防护→攻击失效"闭环。
- 副产物教学点：内存数组存储每次 tsx watch 重启丢数据 → 可重复实验需要种子脚本（生产对应物：迁移+种子文件）。

## 交付物状态

- [x] day03 工程（含白名单版 sort）+ typecheck 通过
- [x] 题组 3 问答记录（INTERVIEW_QUESTIONS.md 已沉淀）
- [x] D3-A 记录表 + 三问闭环
- [x] D3-B 攻防闭环
- [ ] Day 4 待办：错误契约统一改造（三条错误格式并存→唯一出口）、path 参数校验、list Keyset 化

## 教学观察

学员两次要求"直接说结论/跳过贴输出"（D3-B 中途）——与 C3"敲完没跑"同源的省步骤倾向，已两次以"证据纪律"挡回并要求补实证。模式在收敛（最终均完成闭环），持续观察。

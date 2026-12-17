# 模块 D · Day 05：API_SPEC 草案审查实战 + 题组 5「增删改进阶与幂等写入」

## 今日安排

- API 草案审查实战：AI 乙方交付 api-spec-draft-v0.md（埋点 9 处），学习者任甲方 reviewer
- 主线：题组 5 六题（Q4 开庭先行——裁决审查存疑项）
- D1 阶段验收延至 Day 6 模拟面试日后（Day 7 复盘日对照标准逐项过）

---

## 审查实战记录（api-spec-review-round1.md）

**埋点 9 处全部被揪出**：password_hash 泄露 / POST 201 / read-events GET / 错误码命名 / 500 示例泄露 / sort 无白名单含内部字段 / DELETE 走 query / login 双码枚举 / 列表 OFFSET 违反契约。
**驳回 2 条**（审查人误判已纠正）：EMAIL_EXISTS 归 409 正确（4xx 语义）；WRONG_PASSWORD 归 401 正确（凭证无效）。
**过程教训**：漏项首轮全在参数表/路径细节（page/size、sort 说明、?id=5）——"没看到"而非"不懂"；一条意见曾以"数据量不大"默默合理化，被驳回并确立流程：**契约审查依据已定规范，变更须正式修订文档+登记重审触发条件**。

## 题组 5 成绩

- Q4 重复收藏判案 ✅（事实复述：1 次扣费/201/PK+rowCount 门控；裁决：写操作默认幂等，409 留给真并发冲突——审查存疑项正式销案）
- Q1 RETURNING ✅（竞态补具体：A、B 同插，反查拿到后插者的 id）
- Q2 ON CONFLICT 两模式 ✅（选型对：收藏 NOTHING/已读 UPDATE；选错事故补全：无声改写 vs 无声丢失）
- Q3 幂等 f(f(x)) 论证 ✅（首答一句太薄，三段展开：间隙故事/失败路径破坏幂等/幂等地基是约束不是自觉）
- Q5 批量部分失败 ✅（定性框架：整体→回滚重试免费/独立→逐条报告；errors[].index 消费契约）
- Q6 UPDATE 门控 ✅（首答"没更新成功"太薄，三种含义展开：不存在/无权的/同值仍成功；一次语句=存在性+权限+更新）

## 与模块 B4 的会师点（学习网络形成证据）

ON CONFLICT = B4 唯一约束幂等；affected rows 门控 = B4"UPDATE 匹配 0 行不是错误"+ C3 Day 28 扣费实验；原子化消灭间隙 = B4 抢券"UPDATE 条件自减"同族；幂等成功语义 = Day 1 冒烟 req.id=2 意外复现。

## 交付物状态

- [x] api-spec-draft-v0.md + api-spec-review-round1.md（审查记录含驳回与过程复盘）
- [x] 题组 5 沉淀至 INTERVIEW_QUESTIONS.md（累计 5 组 32 题）
- [ ] Day 6 模拟面试日：抽题 + C3 缓考四题回测 + 薄弱项 #18/#21/#22 回测
- [ ] Day 7 复盘日：对照 D1 验收标准逐项过 + BACKEND_PROGRESS.md 更新
- [ ] 打磨项遗留：错误码前缀归并（INVALID_*→VALIDATION_*）、NaN 文案、X-Request-Id 同值确认

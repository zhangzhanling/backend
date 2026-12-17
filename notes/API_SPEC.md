# API_SPEC（主项目接口规范）

## 1. 统一响应契约（2026-12-09 决策）

成功：{ "data": { "items": [{ "id": '', ... }] } }
失败：{ "error": { "code": '', "message": '', "details": '', "requestId": '' } }

方案A：
  优点：前后端契约更简单直观
  缺点：1. 单条数据/多条数据返回格式不统一 2. 业务数据和元数据混在一起
方案B：
  优点：body形状统一纯净，HTTP语义纯正
  缺点：需要从header里面单独抽取元数据

主项目选定方案A，小项目，消费者主要是自己，处于快速迭代期，使用A更简单直观

## 2. 候选端点（待 Day 4 全面审查）

- POST /api/v1/collections/:cid/resources —— 收藏：创建"收藏集-资源"关系（body: { resourceId }）
读法：向收藏集:cid的成员集合里创建一个成员，路径建立在表collection_item，唯一约束(collection_id, resource_id)
- POST /api/v1/resources/:id/read-events —— 标记已读：创建已读事件（幂等由 (user_id, resource_id) 唯一约束兜底）
读法：将资源:id创建一条已读事件，同一人重复读按（user_id, resource_id）唯一约束兜底，重复提交只更新时间戳
# 知识库系统 API 接口草案 v0（乙方交付，2026-12-12）

> 覆盖范围：用户、资源、标签、收藏集、已读、检索。
> 全局约定：Base URL `/api/v1`；成功响应 `{"data": ...}`；鉴权方式 Bearer Token（细节 D2 阶段定）。

---

## 一、接口清单

### 1. 用户

**POST /api/v1/register** — 注册

请求：`{ "email": "a@b.com", "password": "secret123" }`

响应 201：

```json
{
  "data": {
    "id": 1,
    "email": "a@b.com",
    "password_hash": "$argon2id$v=19$m=65536,t=3,p=4$...",
    "created_at": "2026-12-12T03:00:00Z"
  }
}
```

错误码：`VALIDATION_ERROR`（422）、`EMAIL_EXISTS`（409）。

**设计决策说明 ①**：邮箱已注册返回 409 + `EMAIL_EXISTS`——为了让用户知道该去登录而不是继续注册。（乙方注：评审请重点确认这条）

### 2. 登录

**POST /api/v1/login**

响应 200：`{ "data": { "token": "eyJhbGciOi...", "user": { "id": 1, "email": "a@b.com" } } }`

错误码：`USER_NOT_FOUND`（404，用户不存在）、`WRONG_PASSWORD`（401，密码错误）。

### 3. 资源 CRUD

**GET /api/v1/resources** — 资源列表

参数：

| 参数 | 说明 |
|---|---|
| page | 页码，默认 1 |
| size | 每页条数，默认 20，最大 100 |
| sort | 排序字段，**支持任意字段**，如 `?sort=created_at` / `?sort=price` / `?sort=internal_score` |
| type | 过滤：`article` / `note` / `upload` |
| tag | 过滤：标签名 |

响应 200：

```json
{
  "data": {
    "items": [ { "id": 1, "title": "..." } ],
    "total": 387,
    "page": 1,
    "size": 20
  }
}
```

**GET /api/v1/resources/:id** — 资源详情

响应 200：`{ "data": { "id": 1, "title": "...", "url": "...", "note": "...", "type": "article", "created_at": "..." } }`
错误码：`RESOURCE_NOT_FOUND`（404）。

**POST /api/v1/resources** — 新建资源

请求：`{ "title": "...", "url": "?", "note": "?", "type": "?" }`（title 必填，url/note/type 可选）
响应 **200**：`{ "data": { "id": 1, ... } }`

**设计决策说明 ②**：创建成功返回 200 而非 201——乙方前端框架对 201 的默认处理有 bug，统一 200 规避。（乙方注：评审请重点确认这条）

**PATCH /api/v1/resources/:id** — 更新（局部字段）
响应 200。错误码：`RESOURCE_NOT_FOUND`（404）、`VALIDATION_ERROR`（422）。

**DELETE /api/v1/resources/:id** — 删除
响应 200 + body：`{ "data": { "deleted": true } }`

### 4. 标签

**POST /api/v1/tags** — 新建标签
请求 `{ "title": "前端" }`，响应 201。错误码：`VALIDATION_ERROR`、`TAG_EXISTS`（409）。

**DELETE /api/v1/tags** — 删除标签
参数：`?id=5`
响应 204。

**GET /api/v1/tags** — 我的标签列表
响应 200：`{ "data": { "items": [...] } }`

### 5. 收藏集

**POST /api/v1/collections/:cid/resources** — 收藏资源进收藏集

请求 `{ "resourceId": 123 }`，响应 201。
**已收藏过时返回 409** + `COLLECTION_DUPLICATE`。

**设计决策说明 ③**：重复收藏按冲突处理（409）而非幂等成功——让前端能弹出"已收藏过"提示。（乙方注：评审请重点确认这条）

**DELETE /api/v1/collections/:cid/resources/:rid** — 取消收藏
响应 204。

**GET /api/v1/collections/:cid/resources** — 收藏集内资源列表
参数：`page` / `size` / `sort`（同资源列表）。响应 200，结构同资源列表。

### 6. 已读

**GET /api/v1/resources/:id/read-events** — 标记已读
响应 200：`{ "data": { "read": true } }`。
设计说明：浏览详情页时浏览器自动调用本接口记录已读。

### 7. 检索

**GET /api/v1/search** — 全文检索
参数：`q`（必填，关键词）、`type`（可选过滤）、`page` / `size`。
响应 200：`{ "data": { "items": [...], "total": 12 } }`

### 8. 批量导入

**POST /api/v1/resources/import** — 批量导入资源
请求：`{ "items": [ { "title": "..." }, ... ] }`（上限 100 条）
响应 200：`{ "data": { "succeeded": 98, "failed": 2, "errors": [ { "index": 3, "code": "DUPLICATE_URL", "message": "..." } ] } }`

---

## 二、全局错误码表

| code | HTTP | 说明 |
|---|---|---|
| VALIDATION_ERROR | 422 | 请求体校验失败 |
| RESOURCE_NOT_FOUND | 404 | 资源不存在 |
| USER_NOT_FOUND | 404 | 用户不存在 |
| EMAIL_EXISTS | 409 | 邮箱已注册 |
| WRONG_PASSWORD | 401 | 密码错误 |
| no_permission | 403 | 无权限 |
| TOKEN_EXPIRED | 401 | 登录已过期 |
| INTERNAL_ERROR | 500 | 服务器内部错误 |

## 三、错误响应示例（乙方提供）

500 示例：

```json
{
  "error": {
    "code": "INTERNAL_ERROR",
    "message": "connect ECONNREFUSED 127.0.0.1:5432\n    at TCPConnectWrap.afterConnect [as oncomplete] (net.js:1141:16)",
    "requestId": "a1b2c3"
  }
}
```

422 示例：

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "请求体校验失败",
    "details": [ { "path": "price", "code": "invalid_type", "message": "expected number, received string" } ],
    "requestId": "a1b2c3"
  }
}
```

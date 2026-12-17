import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import { createApp } from "../src/app";
import { seedProducts } from "../src/lib/seed";

/**
 * 集成测试：钉死统一错误契约 {error:{code,message,details,requestId}} 的形状，
 * 以及 path 参数校验、Keyset 分页（Base64 cursor）行为。
 */

let server: Server;
let base: string;

before(async () => {
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});

after(() => server.close());

async function api(path: string, init?: RequestInit) {
  const res = await fetch(`${base}${path}`, init);
  return { status: res.status, body: await res.json() };
}

function post(body: unknown) {
  return api("/api/products", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** 钉死错误信封形状：只有 error 键；error 内只有 code/message/details/requestId 四键 */
function assertErrorEnvelope(body: any) {
  assert.deepEqual(Object.keys(body), ["error"], "错误响应顶层只能有 error 键");
  const { error } = body;
  assert.deepEqual(
    Object.keys(error).sort(),
    ["code", "details", "message", "requestId"],
    "error 必须且只能有 code/message/details/requestId 四键",
  );
  assert.equal(typeof error.code, "string");
  assert.equal(typeof error.message, "string");
  assert.ok(error.message.length > 0);
  assert.equal(typeof error.requestId, "string");
  assert.match(error.requestId, /^[0-9a-f-]{36}$/, "requestId 必须是 UUID");
  assert.ok(Array.isArray(error.details));
  for (const d of error.details) {
    assert.deepEqual(
      Object.keys(d).sort(),
      ["code", "message", "path"],
      "details 每项必须且只能有 path/code/message 三键",
    );
  }
}

describe("统一错误契约", () => {
  it("422（zod）：请求体校验失败，code/details/requestId 三件套齐全", async () => {
    const { status, body } = await post({ name: "x", price: 1, stock: 1, hack: true });
    assert.equal(status, 422);
    assertErrorEnvelope(body);
    assert.equal(body.error.code, "VALIDATION_ERROR");
    assert.equal(body.error.details[0].code, "unrecognized_keys");
  });

  it("404：资源不存在也走同一契约，code/details/requestId 三件套齐全", async () => {
    const { status, body } = await api("/api/products/999999");
    assert.equal(status, 404);
    assertErrorEnvelope(body);
    assert.equal(body.error.code, "NOT_FOUND");
  });

  it("400：path 参数非法（GET /abc），不再是 404 NaN", async () => {
    const { status, body } = await api("/api/products/abc");
    assert.equal(status, 400);
    assertErrorEnvelope(body);
    assert.equal(body.error.code, "INVALID_PARAMS");
    assert.equal(body.error.details[0].path, "id");
    assert.ok(!body.error.message.includes("NaN"), "错误信息里不允许出现 NaN");
  });

  it("400：path 参数非法（PATCH /abc）", async () => {
    const { status, body } = await api("/api/products/abc", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ price: 1 }),
    });
    assert.equal(status, 400);
    assert.equal(body.error.code, "INVALID_PARAMS");
  });

  it("404：未匹配路由也走同一错误契约", async () => {
    const { status, body } = await api("/api/nope");
    assert.equal(status, 404);
    assertErrorEnvelope(body);
    assert.equal(body.error.code, "ROUTE_NOT_FOUND");
  });

  it("400：非法 JSON 请求体", async () => {
    const res = await fetch(`${base}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad json",
    });
    const body = await res.json();
    assert.equal(res.status, 400);
    assertErrorEnvelope(body);
    assert.equal(body.error.code, "INVALID_JSON");
  });

  it("响应头带 X-Request-Id 且与错误体一致", async () => {
    const res = await fetch(`${base}/api/products/abc`);
    const body = await res.json();
    assert.equal(res.headers.get("x-request-id"), body.error.requestId);
  });
});

describe("Keyset 分页", () => {
  it("25 条种子：第 1 页 20 条 + 第 2 页 5 条 + nextCursor 为 null", async () => {
    await seedProducts(base); // 25 个价格各异的商品

    const seen: number[] = [];
    let cursor: string | null = null;
    const pageSizes: number[] = [];
    let firstPageCursor: string | null = null;
    let guard = 0;

    do {
      const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
      const { status, body } = await api(`/api/products${qs}`);
      assert.equal(status, 200);
      assert.deepEqual(Object.keys(body), ["data"]);
      assert.deepEqual(Object.keys(body.data).sort(), ["items", "nextCursor"]);
      assert.ok(Array.isArray(body.data.items));

      if (firstPageCursor === null) firstPageCursor = body.data.nextCursor;
      pageSizes.push(body.data.items.length);
      for (const item of body.data.items) seen.push(item.id);
      cursor = body.data.nextCursor;
      assert.ok(guard++ < 10, "分页不应超过 10 页");
    } while (cursor !== null);

    assert.deepEqual(pageSizes, [20, 5], "默认 limit=20，页大小应为 20/5");
    for (let i = 1; i < seen.length; i++) {
      assert.ok(seen[i] > seen[i - 1], "id 必须严格递增（Keyset 有序性）");
    }
    assert.equal(seen.length, 25);

    // nextCursor 形状：Base64 编码的 {"id":20}
    const decoded = JSON.parse(
      Buffer.from(String(firstPageCursor), "base64").toString("utf8"),
    );
    assert.deepEqual(decoded, { id: 20 }, "首页 nextCursor 应是 Base64 {\"id\":20}");
  });

  it("非法 cursor（乱码）→ 400 INVALID_CURSOR", async () => {
    const { status, body } = await api("/api/products?cursor=xyz!!");
    assert.equal(status, 400);
    assertErrorEnvelope(body);
    assert.equal(body.error.code, "INVALID_CURSOR");
    assert.equal(body.error.details[0].path, "cursor");
  });

  it("结构不对的 cursor（JSON 合法但 id 非法）→ 400 INVALID_CURSOR", async () => {
    for (const payload of [{ id: "abc" }, { id: -1 }, {}, { id: 1, extra: 2 }]) {
      const cursor = Buffer.from(JSON.stringify(payload)).toString("base64");
      const { status, body } = await api(
        `/api/products?cursor=${encodeURIComponent(cursor)}`,
      );
      assert.equal(status, 400);
      assert.equal(body.error.code, "INVALID_CURSOR", `cursor=${JSON.stringify(payload)}`);
    }
  });
});

describe("成功响应 {data} 外壳", () => {
  it("创建成功：顶层只有 data，且不带内部字段", async () => {
    const { status, body } = await post({ name: "envelope", price: 42.5, stock: 3 });
    assert.equal(status, 201);
    assert.deepEqual(Object.keys(body), ["data"]);
    assert.equal(body.data.name, "envelope");
    assert.ok(!("internal_cost" in body.data), "出参不允许带内部字段");
  });

  it("详情成功：同样包 {data}", async () => {
    const { body: listed } = await api("/api/products?limit=1");
    const { status, body } = await api(`/api/products/${listed.data.items[0].id}`);
    assert.equal(status, 200);
    assert.deepEqual(Object.keys(body), ["data"]);
    assert.equal(body.data.id, listed.data.items[0].id);
  });
});

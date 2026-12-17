/**
 * Day 10 攻击脚本：token 生命周期攻击三连（P0 实验：攻击→防护闭环）。
 *
 * 攻击 A（过期 access 重放）：等 access 过期再访问 → 期望 401 TOKEN_EXPIRED
 * 攻击 B（旧 refresh 重放）：轮换后拿旧票再刷 → 期望 401 TOKEN_REPLAY + 全部会话被吊销
 * 攻击 C（登出后重放）：logout 后拿 refresh 再刷 → 期望 401 TOKEN_REVOKED
 *
 * 用法：ACCESS_TTL_SECONDS=2 npm run dev 起服务器（终端 1），再 npm run attack2（终端 2）。
 * Windows PowerShell: $env:ACCESS_TTL_SECONDS=2; npm run dev
 */
const BASE = "http://localhost:3100";

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

async function login(): Promise<{ status: number; pair: TokenPair }> {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "alice@example.com", password: "Passw0rd!123" }),
  });
  const body = (await res.json()) as { data: TokenPair };
  return { status: res.status, pair: body.data };
}

async function getMe(accessToken: string): Promise<{ status: number; body: unknown }> {
  const res = await fetch(`${BASE}/api/auth/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return { status: res.status, body: await res.json() };
}

async function refresh(token: string): Promise<{ status: number; body: unknown }> {
  const res = await fetch(`${BASE}/api/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken: token }),
  });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
}

async function logout(token: string): Promise<number> {
  const res = await fetch(`${BASE}/api/auth/logout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken: token }),
  });
  return res.status;
}

function report(name: string, expect: string, actual: { status: number; body: unknown }) {
  const pass = actual.status === 401;
  console.log(`\n${pass ? "✅" : "❌"} ${name}`);
  console.log(`   期望: ${expect}`);
  console.log(`   实际: HTTP ${actual.status}`, JSON.stringify(actual.body));
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  // ===== 攻击 A：过期 access token 重放 =====
  console.log("=== 攻击 A：过期 access 重放 ===");
  const { status, pair } = await login();
  console.log(`登录: HTTP ${status}`);
  const fresh = await getMe(pair.accessToken);
  console.log(`基线（新鲜 access）: HTTP ${fresh.status}`, JSON.stringify(fresh.body));

  console.log("等待 access 过期（TTL 2 秒 + 1 秒余量）...");
  await sleep(3000);
  report(
    "攻击A · 过期 access 重放",
    "401 TOKEN_EXPIRED（签名仍合法，但 exp 声明已过期——完整性≠时效性）",
    await getMe(pair.accessToken)
  );

  // ===== 攻击 B：旧 refresh 重放（轮换后） =====
  console.log("\n=== 攻击 B：旧 refresh 重放 ===");
  const r1 = await refresh(pair.refreshToken); // 正常轮换
  console.log(`正常刷新（第 1 次）: HTTP ${r1.status} ← 旧票应已作废，拿到新票`);
  if (r1.status !== 200) throw new Error("轮换失败，先检查服务器");
  const newPair = (r1.body as { data: TokenPair }).data;

  report(
    "攻击B · 旧 refresh 重放（已被轮换的票再来刷）",
    "401 TOKEN_REPLAY（服务端记录显示它已轮换 → 泄露信号 → 吊销全部会话）",
    await refresh(pair.refreshToken)
  );

  console.log("\n🔍 验证核弹半径：重放触发了全用户吊销，新票应该也死了——");
  report(
    "攻击B 余波 · 轮换发的新 refresh 再刷",
    "401 TOKEN_REVOKED（全部会话已吊销，新票陪葬）",
    await refresh(newPair.refreshToken)
  );

  // ===== 攻击 C：登出后重放 =====
  console.log("\n=== 攻击 C：登出后重放 ===");
  const { pair: pair2 } = await login();
  console.log(`重新登录: HTTP 200，登出: HTTP ${await logout(pair2.refreshToken)}`);
  report(
    "攻击C · 登出后 refresh 重放",
    "401 TOKEN_REVOKED（登出=服务端吊销，客户端删 token 不算数）",
    await refresh(pair2.refreshToken)
  );
}

main().catch((err) => {
  console.error("攻击脚本执行失败（ACCESS_TTL_SECONDS=2 起服务器了没？）", err);
  process.exit(1);
});

export {};

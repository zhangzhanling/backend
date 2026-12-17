/**
 * Day 9 攻击脚本：JWT 篡改攻击三连（对应 P0 实验"攻击→防护"闭环）。
 *
 * 攻击 1（篡改 payload）：改 sub 成另一个用户，旧签名原样拼回 → 期望 401
 * 攻击 2（alg:none）：header 改成 {alg:"none"}、删掉签名 → 期望 401
 * 攻击 3（明文可读演示）：解码 payload 证明"JWT 不保密"
 *
 * 用法：先 npm run dev 起服务器（端口 3100），再开一个终端 npm run attack。
 */
const BASE = "http://localhost:3100";

function b64urlDecode(s: string): string {
  return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
}
function b64urlEncode(s: string): string {
  return Buffer.from(s, "utf8").toString("base64url");
}

async function getMe(token: string): Promise<{ status: number; body: unknown }> {
  const res = await fetch(`${BASE}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return { status: res.status, body: await res.json() };
}

function report(name: string, expect: string, actual: { status: number; body: unknown }) {
  const pass = actual.status === 401;
  console.log(`\n${pass ? "✅" : "❌"} ${name}`);
  console.log(`   期望: ${expect}`);
  console.log(`   实际: HTTP ${actual.status}`, JSON.stringify(actual.body));
}

async function main() {
  // 0. 正常登录，拿到合法 token
  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "alice@example.com", password: "Passw0rd!123" }),
  });
  const loginBody = (await loginRes.json()) as { data: { token: string } };
  const token = loginBody.data.token;
  const [header, payload, signature] = token.split(".");
  console.log(`合法登录: HTTP ${loginRes.status}`);
  console.log(`token = ${header}.${payload}.${signature.slice(0, 12)}...`);

  // 攻击 3 提前演示：payload 只是 Base64，谁都能读
  console.log(`\n🔍 payload 明文解码: ${b64urlDecode(payload)}  ← JWT 不保密，别放敏感数据`);

  // 基线：合法 token 能过
  const baseline = await getMe(token);
  console.log(`\n基线（合法 token）: HTTP ${baseline.status}`, JSON.stringify(baseline.body));

  // 攻击 1：篡改 payload —— sub 改成 2 号用户 bob，签名段原样拼回
  const forgedPayload = b64urlEncode(
    JSON.stringify({ ...JSON.parse(b64urlDecode(payload)), sub: 2, email: "bob@example.com" })
  );
  const tamperedToken = `${header}.${forgedPayload}.${signature}`;
  report(
    "攻击1 · 篡改 payload（alice→bob，签名未重算）",
    "401 TOKEN_INVALID（重算签名对不上）",
    await getMe(tamperedToken)
  );

  // 攻击 2：alg:none —— 签名删掉，header 宣称"无算法"
  const noneHeader = b64urlEncode(JSON.stringify({ alg: "none", typ: "JWT" }));
  const noneToken = `${noneHeader}.${forgedPayload}.`; // 第三段为空
  report(
    "攻击2 · alg:none（删掉签名，自称无需校验）",
    "401 TOKEN_INVALID（算法白名单拦截）",
    await getMe(noneToken)
  );

  // 攻击 1b：连签名一起伪造（攻击者瞎编第三段）
  report(
    "攻击1b · 连签名段一起瞎编",
    "401 TOKEN_INVALID",
    await getMe(`${header}.${forgedPayload}.ZmFrZS1zaWduYXR1cmU`)
  );
}

main().catch((err) => {
  console.error("攻击脚本执行失败（服务器起来了没？）", err);
  process.exit(1);
});

export {};

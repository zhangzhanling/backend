/**
 * 认证领域层 v2：access + refresh 双令牌。
 *
 * 实验关注点（对应题组 8）：
 * - access：短寿命，纯 JWT 无状态验签（卡 2：无状态的范围）
 * - refresh：长寿命，但**必须服务端有记录**才能撤销（卡 1 要点②）
 *   存储只存 sha256 哈希——库泄露 ≠ 凭证泄露（卡 4：哈希存储同理密码）
 * - 轮换（rotation）：refresh 每用一次就换新，旧的立即作废；
 *   旧 refresh 重放 = 泄露/重放信号（卡 1 要点①）
 */
import jwt from "jsonwebtoken";
import { createHash, randomUUID } from "node:crypto";

/** 实验用密钥。真实项目放环境变量/密钥管理服务，access 和 refresh 用不同密钥更佳。 */
const JWT_SECRET = process.env.JWT_SECRET ?? "lab-secret-do-not-use-in-prod";

/** access 15 分钟；实验可用 ACCESS_TTL_SECONDS=2 秒亲见过期 */
export const ACCESS_TTL_SECONDS = Number(process.env.ACCESS_TTL_SECONDS ?? 15 * 60);
const REFRESH_TTL_SECONDS = Number(process.env.REFRESH_TTL_SECONDS ?? 14 * 24 * 3600);

const ALLOWED_ALGORITHMS = ["HS256"] as const;

export interface AccessTokenClaims {
  sub: number;
  email: string;
}

export interface RefreshTokenClaims {
  sub: number;
  sid: string; // session id —— 定位服务端存储里的那条会话记录
}

export function signAccessToken(claims: AccessTokenClaims): string {
  return jwt.sign(claims, JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: ACCESS_TTL_SECONDS,
  });
}

export function signRefreshToken(claims: RefreshTokenClaims): string {
  return jwt.sign(claims, JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: REFRESH_TTL_SECONDS,
  });
}

export function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

export function newSessionId(): string {
  return randomUUID();
}

// ---------- access 验签（四步：拆三段 → 算法白名单 → 重算签名比对 → 查 exp） ----------
export type AccessVerifyResult =
  | { ok: true; claims: AccessTokenClaims }
  | { ok: false; reason: "TOKEN_MISSING" | "TOKEN_INVALID" | "TOKEN_EXPIRED" };

export function verifyAccessToken(authHeader: string | undefined): AccessVerifyResult {
  if (!authHeader) return { ok: false, reason: "TOKEN_MISSING" };
  const [scheme, token] = authHeader.split(" ");
  if (scheme !== "Bearer" || !token) return { ok: false, reason: "TOKEN_INVALID" };

  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: [...ALLOWED_ALGORITHMS] });
    const { sub, email } = decoded as Record<string, unknown>;
    if (typeof sub !== "number" || typeof email !== "string") {
      return { ok: false, reason: "TOKEN_INVALID" };
    }
    return { ok: true, claims: { sub, email } };
  } catch (err) {
    if (err instanceof Error && err.name === "TokenExpiredError") {
      return { ok: false, reason: "TOKEN_EXPIRED" };
    }
    return { ok: false, reason: "TOKEN_INVALID" };
  }
}

// ---------- refresh 验签：只验签，**不在这里判撤销**——撤销要看服务端存储 ----------
export type RefreshVerifyResult =
  | { ok: true; claims: RefreshTokenClaims }
  | { ok: false; reason: "TOKEN_INVALID" | "TOKEN_EXPIRED" };

export function verifyRefreshToken(token: string): RefreshVerifyResult {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: [...ALLOWED_ALGORITHMS] });
    const { sub, sid } = decoded as Record<string, unknown>;
    if (typeof sub !== "number" || typeof sid !== "string") {
      return { ok: false, reason: "TOKEN_INVALID" };
    }
    return { ok: true, claims: { sub, sid } };
  } catch (err) {
    if (err instanceof Error && err.name === "TokenExpiredError") {
      return { ok: false, reason: "TOKEN_EXPIRED" };
    }
    return { ok: false, reason: "TOKEN_INVALID" };
  }
}

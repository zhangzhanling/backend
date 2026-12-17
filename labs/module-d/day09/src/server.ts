/**
 * Day 9/10 实验服务器 v2：登录签发双令牌 + /refresh 轮换 + /logout 吊销 + 受保护接口。
 * 统一错误契约：{ error: { code, message, requestId } }
 *
 * 实验安全说明：refresh token 放在响应 body 里是为了脚本好拿。
 * 生产必须 Set-Cookie HttpOnly（题组 7 卡 4），JS 读不到，XSS 偷不走长期凭证。
 */
import express, { type NextFunction, type Request, type Response } from "express";
import argon2 from "argon2";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  sha256,
  newSessionId,
  ACCESS_TTL_SECONDS,
} from "./auth.js";
import {
  createSession,
  findSession,
  revokeSession,
  revokeAllSessionsOfUser,
} from "./sessions.js";
import { findUserByEmail, findUserById, seedUsers } from "./users.js";
import { listNotes, getNote, deleteNote, createNote, VULNERABLE } from "./notes.js";

const app = express();
app.use(express.json());

app.use((req, res, next) => {
  const requestId = randomUUID();
  res.setHeader("X-Request-Id", requestId);
  (req as Request & { requestId: string }).requestId = requestId;
  next();
});

function fail(res: Response, status: number, code: string, message: string, req: Request): void {
  res.status(status).json({
    error: { code, message, requestId: (req as Request & { requestId: string }).requestId },
  });
}

const loginSchema = z.object({
  email: z.string().email("email 格式不正确"),
  password: z.string().min(8, "password 至少 8 位"),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

app.post("/api/auth/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 422, "VALIDATION_PARAMS", "请求体校验失败", req);
  const { email, password } = parsed.data;

  // 题组 6 卡 2：用户不存在和密码错误走同一条失败路径（防邮箱存在性探测）
  const user = findUserByEmail(email);
  const hashToCheck = user?.passwordHash ?? (await argon2.hash("dummy-password"));
  const passwordOk = await argon2.verify(hashToCheck, password);
  if (!user || !passwordOk) {
    return fail(res, 401, "AUTH_INVALID_CREDENTIALS", "邮箱或密码错误", req);
  }

  // 双令牌签发：access 无状态短寿命；refresh 有服务端记录（撤销能力的来源）
  // 顺序：先生成 sid → 用它签 refresh → 按哈希建会话记录（只签一次）
  const accessToken = signAccessToken({ sub: user.id, email: user.email });
  const sid = newSessionId();
  const refreshToken = signRefreshToken({ sub: user.id, sid });
  createSession(sid, user.id, refreshToken);

  res.status(200).json({
    data: { accessToken, refreshToken, accessTtlSeconds: ACCESS_TTL_SECONDS },
  });
});

/**
 * 刷新 + 轮换（题组 8 卡 1 要点①）：
 * 验签 → 查服务端记录（被吊销？被轮换过？哈希匹配？）→ 全部通过才发新票，旧票即刻作废。
 * 旧 refresh 重放 = 记录里它已被轮换 → 判定泄露信号 → 吊销该用户全部会话。
 */
app.post("/api/auth/refresh", (req, res) => {
  const parsed = refreshSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 422, "VALIDATION_PARAMS", "请求体校验失败", req);
  const { refreshToken } = parsed.data;

  const v = verifyRefreshToken(refreshToken);
  if (!v.ok) return fail(res, 401, v.reason, "刷新令牌无效或已过期", req);

  const session = findSession(v.claims.sid);
  if (!session || session.revoked) {
    return fail(res, 401, "TOKEN_REVOKED", "会话已被吊销", req);
  }
  if (session.rotatedTo !== null) {
    // 这张票已经被轮换掉了——现在又来，说明要么客户端丢了新票，要么被偷了
    const n = revokeAllSessionsOfUser(v.claims.sub);
    console.warn(`[重放检测] 用户 ${v.claims.sub} 的旧 refresh 重放，已吊销其 ${n} 条会话`);
    return fail(res, 401, "TOKEN_REPLAY", "检测到凭证重放，全部会话已吊销", req);
  }
  if (session.tokenHash !== sha256(refreshToken)) {
    return fail(res, 401, "TOKEN_INVALID", "刷新令牌与服务端记录不符", req);
  }

  // 轮换：旧记录作废（留 rotatedTo 指针），新会话延续（同样只签一次）
  const user = findUserById(v.claims.sub);
  const accessToken = signAccessToken({ sub: user!.id, email: user!.email });
  const newSid = newSessionId();
  const newRefresh = signRefreshToken({ sub: user!.id, sid: newSid });
  const newSession = createSession(newSid, user!.id, newRefresh);
  session.rotatedTo = newSession.sid;
  session.lastSeenAt = Date.now();

  res.status(200).json({
    data: { accessToken, refreshToken: newRefresh, accessTtlSeconds: ACCESS_TTL_SECONDS },
  });
});

/** 登出 = 服务端吊销 refresh（题组 8 卡 3：真正的登出动作永远在服务端） */
app.post("/api/auth/logout", (req, res) => {
  const parsed = refreshSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 422, "VALIDATION_PARAMS", "请求体校验失败", req);
  const v = verifyRefreshToken(parsed.data.refreshToken);
  if (v.ok) {
    const session = findSession(v.claims.sid);
    if (session) revokeSession(session);
  }
  // 幂等：不管令牌什么状态，登出都返回 204（题组 5：写操作默认幂等）
  res.status(204).send();
});

app.get("/api/auth/me", (req, res) => {
  const result = verifyAccessToken(req.headers.authorization);
  if (!result.ok) {
    const message =
      result.reason === "TOKEN_MISSING"
        ? "未提供访问令牌"
        : result.reason === "TOKEN_EXPIRED"
          ? "访问令牌已过期"
          : result.reason === "TOKEN_INVALID"
            ? "访问令牌无效或已被篡改"
            : "访问令牌已被吊销";
    return fail(res, 401, result.reason, message, req);
  }
  const user = findUserById(result.claims.sub);
  if (!user) return fail(res, 401, "TOKEN_INVALID", "令牌对应用户不存在", req);
  res.status(200).json({ data: { userId: user.id, email: user.email } });
});

// ============ Day 11：笔记资源（水平越权攻防实验场） ============

/** 认证中间件：验签通过才放行，并把 userId 挂到 req 上（#24 三行规则第 1 行） */
function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const result = verifyAccessToken(req.headers.authorization);
  if (!result.ok) {
    const message =
      result.reason === "TOKEN_MISSING"
        ? "未提供访问令牌"
        : result.reason === "TOKEN_EXPIRED"
          ? "访问令牌已过期"
          : "访问令牌无效或已被篡改";
    return fail(res, 401, result.reason, message, req);
  }
  (req as Request & { userId: number }).userId = result.claims.sub;
  next();
}

app.get("/api/notes", requireAuth, listNotes);
app.post("/api/notes", requireAuth, createNote);
app.get("/api/notes/:id", requireAuth, getNote);
app.delete("/api/notes/:id", requireAuth, deleteNote);

app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  void next;
  console.error(err);
  fail(res, 500, "INTERNAL_ERROR", "服务器内部错误", req);
});

const PORT = Number(process.env.PORT ?? 3100);
void seedUsers().then(() => {
  app.listen(PORT, () =>
    console.log(
      `[day09 v3] 实验服务器就绪: http://localhost:${PORT} (access TTL ${ACCESS_TTL_SECONDS}s, ` +
        `${VULNERABLE ? "⚠️ 裸奔模式：越权洞开" : "✅ 设防模式：owner 过滤已启用"})`,
    ),
  );
});

/**
 * 会话存储（refresh token 的服务端记录——撤销能力的来源，题组 8 卡 1 要点②）。
 * 内存 Map 实验专用；生产是数据库表 (user_id, device_id, token_hash, created_at, last_seen_at)。
 *
 * 关键设计：
 * - 存 sha256(token)，不存明文（卡 4：库泄露 ≠ 凭证泄露）
 * - 轮换 = 旧记录作废 + 新记录插入，同 sid 延续会话
 * - 重放检测：拿着一个"已被轮换掉的"token 来 = 要么客户端丢了新票要么被偷了 → 吊销该用户全部会话
 */
import { sha256 } from "./auth.js";

export interface SessionRecord {
  sid: string;
  userId: number;
  tokenHash: string; // sha256(refresh token)
  rotatedTo: string | null; // 轮换后指向新 sid；非 null 说明这张票已作废
  revoked: boolean;
  createdAt: number;
  lastSeenAt: number;
}

const sessions = new Map<string, SessionRecord>();

export function createSession(sid: string, userId: number, refreshToken: string): SessionRecord {
  const rec: SessionRecord = {
    sid,
    userId,
    tokenHash: sha256(refreshToken),
    rotatedTo: null,
    revoked: false,
    createdAt: Date.now(),
    lastSeenAt: Date.now(),
  };
  sessions.set(rec.sid, rec);
  return rec;
}

export function findSession(sid: string): SessionRecord | undefined {
  return sessions.get(sid);
}

export function touchSession(rec: SessionRecord): void {
  rec.lastSeenAt = Date.now();
}

/** 登出 / 踢设备：吊销单条会话 */
export function revokeSession(rec: SessionRecord): void {
  rec.revoked = true;
}

/** 重放检测触发的核弹：吊销该用户全部会话 */
export function revokeAllSessionsOfUser(userId: number): number {
  let n = 0;
  for (const rec of sessions.values()) {
    if (rec.userId === userId && !rec.revoked) {
      rec.revoked = true;
      n++;
    }
  }
  return n;
}

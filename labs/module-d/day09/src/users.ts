/**
 * 内存用户存储（实验专用，生产是数据库 + 仓储层）。
 * 启动时用 argon2 现算哈希，顺便让你再看一眼慢哈希长什么样。
 */
import argon2 from "argon2";

export interface UserRecord {
  id: number;
  email: string;
  passwordHash: string;
}

const SEED_USERS: Array<{ id: number; email: string; password: string }> = [
  { id: 1, email: "alice@example.com", password: "Passw0rd!123" },
  { id: 2, email: "bob@example.com", password: "Hunter2@456" },
];

let users: UserRecord[] = [];

export async function seedUsers(): Promise<void> {
  users = await Promise.all(
    SEED_USERS.map(async (u) => ({
      id: u.id,
      email: u.email,
      passwordHash: await argon2.hash(u.password),
    }))
  );
  console.log("[seed] 2 个用户已就绪（argon2 哈希）");
}

export function findUserByEmail(email: string): UserRecord | undefined {
  return users.find((u) => u.email === email);
}

export function findUserById(id: number): UserRecord | undefined {
  return users.find((u) => u.id === id);
}

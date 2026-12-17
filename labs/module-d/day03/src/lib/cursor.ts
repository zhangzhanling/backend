import { z, ZodError } from "zod";
import { errors, zodDetails } from "../errors";

/**
 * Keyset 游标编解码（API_SPEC v0.1）：
 * - nextCursor = Base64( JSON.stringify({ id }) )，例如 {"id":20} -> eyJpZCI6MjB9
 * - 解码/结构校验失败一律 400 INVALID_CURSOR，绝不默默执行
 */

const cursorSchema = z.object({ id: z.number().int().positive() }).strict();

export function encodeCursor(id: number): string {
  return Buffer.from(JSON.stringify({ id }), "utf8").toString("base64");
}

const bad = (code: string, message: string) =>
  errors.invalidCursor([{ path: "cursor", code, message }]);

export function decodeCursor(cursor: string): number {
  // Node 的 Buffer.from(非法 base64) 不抛错而是产出乱码字节，乱码必然过不了 JSON/结构校验
  const json = Buffer.from(cursor, "base64").toString("utf8");

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw bad("invalid_json", "cursor 格式不正确");
  }

  try {
    return cursorSchema.parse(parsed).id;
  } catch (err) {
    if (err instanceof ZodError) throw errors.invalidCursor(zodDetails(err));
    throw err;
  }
}

/**
 * 笔记资源层：水平越权攻防实验场。
 *
 * 阶段一（裸奔版，学员先攻击）：vulnerable=true 时查询不带 owner 过滤，
 *   演示"先查出来再比对"为什么拦不住泄露。
 * 阶段二（设防版）：查询条件带 AND user_id = $2，根本查不出来。
 *
 * 数据用内存数组模拟 SQL WHERE —— 语义等价：filter 相当于 WHERE，find 相当于 AND 条件。
 */
import type { Request, Response } from "express";

export interface NoteRecord {
  id: number;
  userId: number; // owner —— 水平越权防线就压在这个字段上
  title: string;
  content: string;
}

let nextId = 5;
const notes: NoteRecord[] = [
  { id: 1, userId: 1, title: "alice 的购物清单", content: "牛奶、鸡蛋" },
  { id: 2, userId: 1, title: "alice 的周报草稿", content: "本周完成了..." },
  { id: 3, userId: 2, title: "bob 的密码本", content: "银行密码是 123456" },
  { id: 4, userId: 2, title: "bob 的离职计划", content: "下个月提离职" },
];

/** 阶段开关：true = 裸奔（越权洞开），false = 设防（SQL 层过滤） */
export const VULNERABLE = process.env.VULNERABLE !== "false";

export function listNotes(req: Request, res: Response): void {
  const me = (req as Request & { userId: number }).userId; // 认证中间件已保证存在
  if (VULNERABLE) {
    // 裸奔：只按 id 查，owner 条件缺失 —— 水平越权洞开
    res.status(200).json({ data: notes.map(({ id, userId, title }) => ({ id, userId, title })) });
    return;
  }
  // 设防：WHERE user_id = me —— 别人的笔记根本不进入结果集
  res.status(200).json({
    data: notes.filter((n) => n.userId === me).map(({ id, userId, title }) => ({ id, userId, title })),
  });
}

export function getNote(req: Request, res: Response): void {
  const me = (req as Request & { userId: number }).userId;
  const id = Number(req.params.id);

  if (VULNERABLE) {
    // 裸奔经典形态：只验 token（requireAuth 已做），拿 id 直接查——
    // 连"查出来再比对"那层 if 都没有，owner 校验完全缺失
    const note = notes.find((n) => n.id === id);
    if (!note) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "笔记不存在" } });
      return;
    }
    res.status(200).json({ data: note });
    return;
  }

  // 设防：查询即过滤。0 条 = "不存在或不是你的"，对外统一 404（存在性即情报）
  const note = notes.find((n) => n.id === id && n.userId === me);
  if (!note) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "笔记不存在" } });
    return;
  }
  res.status(200).json({ data: note });
}

export function deleteNote(req: Request, res: Response): void {
  const me = (req as Request & { userId: number }).userId;
  const id = Number(req.params.id);

  if (VULNERABLE) {
    // 裸奔：DELETE 不带 owner 条件——B 的笔记被 A 删了，连比对环节都没有
    const idx = notes.findIndex((n) => n.id === id);
    if (idx === -1) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "笔记不存在" } });
      return;
    }
    notes.splice(idx, 1);
    res.status(204).send();
    return;
  }

  // 设防：删除条件带 owner —— rowCount 门控（题组 5 Q6 + #24 三行规则第 3 行）
  const idx = notes.findIndex((n) => n.id === id && n.userId === me);
  if (idx === -1) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "笔记不存在" } });
    return;
  }
  notes.splice(idx, 1);
  res.status(204).send();
}

/** 造一条新笔记（测试用） */
export function createNote(req: Request, res: Response): void {
  const me = (req as Request & { userId: number }).userId;
  const { title, content } = req.body as { title?: string; content?: string };
  const note: NoteRecord = { id: nextId++, userId: me, title: title ?? "新笔记", content: content ?? "" };
  notes.push(note);
  res.status(201).json({ data: note });
}

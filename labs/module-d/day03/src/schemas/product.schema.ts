import { z } from "zod";

/**
 * 入参校验 schema —— 独立文件，与路由/业务解耦。
 *
 * 规则：
 * 1. 创建 / 更新两个 schema 分开：创建必填，更新全字段可选（partial 语义）。
 * 2. 创建 schema 开 .strict()：未知字段直接 422，不静默丢弃。
 * 3. 数字字段用严格 z.number()：字符串 "19.9" / true 一律拒绝，不用 coerce。
 */

const productFields = {
  name: z
    .string({ error: "name 必须是字符串" })
    .min(1, "name 不能为空")
    .max(100, "name 最长 100 字符"),
  price: z
    .number({ error: "price 必须是数字，传字符串（如 \"19.9\"）会被拒绝" })
    .positive("price 必须大于 0"),
  stock: z
    .number({ error: "stock 必须是数字" })
    .int("stock 必须是整数")
    .nonnegative("stock 不能为负"),
  tags: z.array(z.string()).max(10, "tags 最多 10 个").optional(),
};

/** 创建：字段必填 + strict —— 未知字段 422 */
export const createProductSchema = z.object(productFields).strict();

/** 更新：全字段可选 + strict —— 传空对象没有意义，至少给一个字段 */
export const updateProductSchema = z
  .object(productFields)
  .partial()
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "更新请求至少提供一个字段",
    path: [],
  });

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

/**
 * path 参数校验。
 * URL 路径段本质是字符串，这里用 z.coerce.number() 是 coerce 的正确使用场景
 * （不同于 body 严格 z.number()）："abc" 转 NaN 过不了 int/positive，直接 400。
 */
export const idParamSchema = z.object({
  id: z.coerce.number({ error: "id 必须是数字" }).int("id 必须是整数").positive("id 必须大于 0"),
});

/** list 接口 query：Keyset 分页参数。cursor 是 Base64 字符串，结构校验在 lib/cursor.ts（400 INVALID_CURSOR） */
export const listQuerySchema = z
  .object({
    cursor: z.string().optional(),
    limit: z.coerce.number().int().positive().max(100).default(20),
  })
  .strict();

export type IdParam = z.infer<typeof idParamSchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;

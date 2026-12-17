import type { CreateProductInput, UpdateProductInput } from "../schemas/product.schema";

/**
 * 仓储层（示例用内存数组代替数据库，白名单写法与 SQL 列名一一对应）。
 *
 * 写库白名单：显式列出允许写入的列，绝不 `...body` / `INSERT ... VALUES(*)`。
 * 即使上层校验被绕过，未知字段也到不了"存储层"。
 */

export interface ProductRow {
  id: number;
  name: string;
  price: number;
  stock: number;
  tags: string[] | null;
  /** —— 以下为内部字段，出参一律不返回 —— */
  internal_cost: number; // 内部成本价
  created_at: string;
  updated_at: string;
}

/** 允许写入的列白名单（= schema 字段，但这里是独立的最后一道防线） */
const WRITABLE_COLUMNS = ["name", "price", "stock", "tags"] as const;
type WritableColumn = (typeof WRITABLE_COLUMNS)[number];

/** 只从 payload 中挑白名单内的字段，得到一个类型安全的部分对象 */
function pickWhitelist<T extends Record<string, unknown>>(payload: T) {
  const out: Partial<Record<WritableColumn, unknown>> = {};
  for (const col of WRITABLE_COLUMNS) {
    if (col in payload) out[col] = payload[col];
  }
  return out as Partial<Pick<ProductRow, WritableColumn>>;
}

export class ProductRepository {
  private rows: ProductRow[] = [];
  private seq = 0;
  private now = () => new Date().toISOString();

  create(input: CreateProductInput): ProductRow {
    this.seq += 1;
    const row: ProductRow = {
      id: this.seq,
      // 显式逐字段赋值，等价于 INSERT (name, price, stock, tags) VALUES (?, ?, ?, ?)
      ...(pickWhitelist(input) as Pick<ProductRow, WritableColumn>),
      internal_cost: Math.round(input.price * 0.6), // 内部字段由服务端生成，客户端无法控制
      created_at: this.now(),
      updated_at: this.now(),
    };
    this.rows.push(row);
    return row;
  }

  update(id: number, input: UpdateProductInput): ProductRow | undefined {
    const row = this.rows.find((r) => r.id === id);
    if (!row) return undefined;

    const patch = pickWhitelist(input); // 白名单过滤，客户端传 internal_cost 也进不来
    for (const col of WRITABLE_COLUMNS) {
      if (patch[col] !== undefined) {
        (row[col] as unknown) = patch[col];
      }
    }
    row.updated_at = this.now();
    return row;
  }

  findById(id: number): ProductRow | undefined {
    return this.rows.find((r) => r.id === id);
  }

  /**
   * Keyset 分页：排序键固定 id 升序，WHERE id > cursor，取 limit+1 行判断是否还有下一页。
   */
  listKeyset(opts: { afterId?: number; limit: number }): { rows: ProductRow[]; hasMore: boolean } {
    const { afterId, limit } = opts;
    let pool = [...this.rows].sort((a, b) => a.id - b.id);
    if (afterId !== undefined) pool = pool.filter((r) => r.id > afterId);
    const page = pool.slice(0, limit + 1);
    const hasMore = page.length > opts.limit;
    return { rows: hasMore ? page.slice(0, opts.limit) : page, hasMore };
  }
}

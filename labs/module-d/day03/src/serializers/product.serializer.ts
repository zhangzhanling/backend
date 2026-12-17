import type { ProductRow } from "../repositories/product.repository";

/** 出参序列化：显式列出对外字段，内部字段（internal_cost 等）绝不带出 */

export interface PublicProduct {
  id: number;
  name: string;
  price: number;
  stock: number;
  tags: string[] | null;
  createdAt: string;
  updatedAt: string;
}

export function toPublicProduct(row: ProductRow): PublicProduct {
  return {
    id: row.id,
    name: row.name,
    price: row.price,
    stock: row.stock,
    tags: row.tags,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    // internal_cost 故意不带出
  };
}

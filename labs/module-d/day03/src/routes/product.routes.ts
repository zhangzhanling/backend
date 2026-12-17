import { Router } from "express";
import { validateBody, validateParams, validateQuery } from "../middleware/validate";
import {
  createProductSchema,
  idParamSchema,
  listQuerySchema,
  updateProductSchema,
  type IdParam,
  type ListQuery,
} from "../schemas/product.schema";
import { ProductService } from "../services/product.service";
import { toPublicProduct } from "../serializers/product.serializer";
import { decodeCursor, encodeCursor } from "../lib/cursor";

export function productRouter(service = new ProductService()): Router {
  const r = Router();

  // parse 在路由入口：validateBody 失败直接 422，handler 拿到的就是安全数据
  r.post("/", validateBody(createProductSchema), (req, res) => {
    const row = service.create(req.body);
    res.status(201).json({ data: toPublicProduct(row) });
  });

  // path 参数校验：abc -> 400 INVALID_PARAMS，不再落到 404 "商品#NaN"
  r.patch("/:id", validateParams(idParamSchema), validateBody(updateProductSchema), (req, res) => {
    const { id } = res.locals.params as IdParam;
    const row = service.update(id, req.body);
    res.json({ data: toPublicProduct(row) });
  });

  r.get("/:id", validateParams(idParamSchema), (req, res) => {
    const { id } = res.locals.params as IdParam;
    res.json({ data: toPublicProduct(service.getById(id)) });
  });

  // Keyset 分页：WHERE id > cursor ORDER BY id，裸数组 -> {data: {items, nextCursor}}
  r.get("/", validateQuery(listQuerySchema), (_req, res) => {
    const { cursor, limit } = res.locals.query as ListQuery;
    // cursor 解析/结构不对 -> 400 INVALID_CURSOR（decodeCursor 内部抛 ApiError）
    const afterId = cursor === undefined ? undefined : decodeCursor(cursor);
    const { rows, hasMore } = service.listKeyset(afterId, limit);
    const items = rows.map(toPublicProduct);
    res.json({
      data: {
        items,
        nextCursor: hasMore && items.length ? encodeCursor(items[items.length - 1].id) : null,
      },
    });
  });

  return r;
}

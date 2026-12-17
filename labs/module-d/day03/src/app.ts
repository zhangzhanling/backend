import express, { type NextFunction, type Request, type Response } from "express";
import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
import { ApiError, errors, zodDetails } from "./errors";
import { productRouter } from "./routes/product.routes";

export function createApp() {
  const app = express();

  // requestId 最先生成：错误响应里必须带；同时透出响应头便于排查
  app.use((_req, res, next) => {
    const requestId = randomUUID();
    res.locals.requestId = requestId;
    res.setHeader("X-Request-Id", requestId);
    next();
  });

  app.use(express.json());

  app.use("/api/products", productRouter());

  // 未匹配路由也走错误中间件，保证错误格式唯一
  app.use((_req, _res, next) => next(errors.routeNotFound()));

  // ===== 错误唯一出口：所有错误在这里被序列化成 {error: {code, message, details, requestId}} =====
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    let e: ApiError;

    if (err instanceof ApiError) {
      e = err;
    } else if (err instanceof ZodError) {
      // 兜底：漏接的 ZodError 一律按请求体校验失败处理
      e = errors.validation(zodDetails(err));
    } else if (err instanceof SyntaxError && "body" in err) {
      e = errors.invalidJson();
    } else {
      console.error(err);
      e = errors.internal();
    }

    res.status(e.status).json({
      error: {
        code: e.code,
        message: e.message,
        details: e.details,
        requestId: res.locals.requestId as string,
      },
    });
  });

  return app;
}

import type { Request, Response, NextFunction } from "express";
import { ZodError, type ZodType } from "zod";
import { errors, zodDetails } from "../errors";

/**
 * 路由入口统一校验中间件族。
 * 成功：把解析后的安全数据挂到 res.locals（Express 5 的 req.query 是只读 getter，
 * 不能赋值），失败：经 errors.* 工厂构造 ApiError —— 错误只从这里进、只从错误中间件出。
 */

export function validateBody<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.body = schema.parse(req.body) as T;
      next();
    } catch (err) {
      next(toApiError(err, errors.validation));
    }
  };
}

export function validateParams<T>(schema: ZodType<T>) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      res.locals.params = schema.parse(req.params);
      next();
    } catch (err) {
      next(toApiError(err, errors.invalidParams));
    }
  };
}

export function validateQuery<T>(schema: ZodType<T>) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      res.locals.query = schema.parse(req.query);
      next();
    } catch (err) {
      next(toApiError(err, errors.invalidParams));
    }
  };
}

function toApiError(
  err: unknown,
  factory: (details: ReturnType<typeof zodDetails>) => Error,
): unknown {
  if (err instanceof ZodError) return factory(zodDetails(err));
  return err; // 非 Zod 错误原样上抛，交给错误中间件兜底
}

import { ZodError } from "zod";

/**
 * 统一错误契约（API_SPEC）：
 *   { error: { code, message, details, requestId } }
 *
 * 唯一出口：
 * - 所有错误只能经 errors.* 工厂构造（或 ApiError 构造函数）；
 * - 序列化只在 app.ts 的错误处理中间件里发生一次。
 */

export type ErrorCode =
  | "VALIDATION_ERROR" // 422 请求体校验失败
  | "VALIDATION_PARAMS" // 400 path / query 参数校验失败
  | "VALIDATION_CURSOR" // 400 分页游标解析失败或结构不对
  | "NOT_FOUND" // 404 资源不存在
  | "ROUTE_NOT_FOUND" // 404 未匹配路由
  | "INVALID_JSON" // 400 请求体不是合法 JSON
  | "INTERNAL_ERROR"; // 500 未分类错误

export interface ErrorDetail {
  path: string;
  code: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details: ErrorDetail[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** ZodError -> details 数组（path / code / message 三字段） */
export function zodDetails(err: ZodError): ErrorDetail[] {
  return err.issues.map((issue) => ({
    path: issue.path.length ? issue.path.join(".") : "(root)",
    code: issue.code,
    message: issue.message,
  }));
}

/** 错误工厂 —— 错误离开服务的唯一构造入口 */
export const errors = {
  validation: (details: ErrorDetail[]) =>
    new ApiError(422, "VALIDATION_ERROR", "请求体校验失败", details),

  invalidParams: (details: ErrorDetail[]) =>
    new ApiError(400, "VALIDATION_PARAMS", "参数校验失败", details),

  invalidCursor: (details: ErrorDetail[]) =>
    new ApiError(400, "VALIDATION_CURSOR", "分页游标无效", details),

  notFound: (what: string) => new ApiError(404, "NOT_FOUND", `${what} 不存在`),

  routeNotFound: () => new ApiError(404, "ROUTE_NOT_FOUND", "路由不存在"),

  invalidJson: () => new ApiError(400, "INVALID_JSON", "请求体不是合法 JSON"),

  internal: () => new ApiError(500, "INTERNAL_ERROR", "服务器内部错误"),
};

// 自定义错误体系：分类依据是类型 + 机器码，不是 message
export class BizError extends Error {
  constructor(message, statusCode, code) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;  // HTTP 状态码
    this.code = code;              // 稳定机器码（前端分支/日志检索用）
  }
}

export class InsufficientBalanceError extends BizError {
  constructor(message = '您的余额不足，请充值后再试') {
    super(message, 402, 'INSUFFICIENT_BALANCE');
  }
}

export class ValidationError extends BizError {
  constructor(message = '请求参数不合法') {
    super(message, 400, 'VALIDATION_ERROR');
  }
}

export class NotFoundError extends BizError {
  constructor(message = '资源不存在') {
    super(message, 404, 'NOT_FOUND');
  }
}

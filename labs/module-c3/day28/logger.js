// 结构化日志器：pino 实例，全应用共享一个（同 db.js 的池——创建权在最外层）
import pino from 'pino';

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',   // 分级闸门：线上 info，排障 DEBUG=debug node app.js
  // pino 默认输出就是结构化 JSON：{level,time,pid,hostname,msg,...}
});

export default logger;

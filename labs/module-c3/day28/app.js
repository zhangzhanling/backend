import express from 'express';
import { pinoHttp } from 'pino-http';
import CollectionController from './controller.js';
import pool from './db.js';
import Repository from './repository.js'
import { BizError } from './errors.js';
import logger from './logger.js';

const app = express();
// 池在最外层创建，逐层往下传（controller → service）
const repository = new Repository()
const collectionController = new CollectionController(pool, repository);

app.use(express.json());

// 请求日志中间件：每个请求生成 reqId，自动记录 method/url/status/耗时
// 业务代码里 req.log.info(...) 打的每条都自带这个 reqId——排障 grep 它即可
app.use(pinoHttp({ logger }));

// 收藏接口：不再 try/catch，错误统一交给错误中间件
app.post('/collection', async (req, res, next) => {
  const { collection_id, user_id, resource_id } = req.body;
  const collection = await collectionController.createCollection(collection_id, user_id, resource_id);
  res.status(201).json(collection);
});

// 统一错误中间件：必须 4 参签名，注册在所有路由之后
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof BizError) {
    // 业务错误也记日志：warn 级 + reqId 串联 + 机器码
    req.log?.warn({ errCode: err.code }, err.message);
    return res.status(err.statusCode).json({ error: err.message, code: err.code });
  }
  // 未知错误：内部细节不进响应（只进日志），给固定文案
  req.log?.error({ err }, '未处理错误');
  res.status(500).json({ error: 'Internal server error', code: 'INTERNAL_ERROR' });
});

app.listen(3000, () => {
  logger.info({ port: 3000 }, 'Server is running');
});

export default app;
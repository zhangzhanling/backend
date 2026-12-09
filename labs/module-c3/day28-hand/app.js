import express from 'express'
import { pinoHttp } from 'pino-http'
import CollectionController from './controller.js'
import pool from './db.js'
import Repository from './repository.js'
import logger from './logger.js'
import { BizError } from './errors.js';

const app = express()

const collectionController = new CollectionController(pool, new Repository())

app.use(express.json())

app.use(pinoHttp({ logger }))

app.use('/collection', async (req, res) => { 
  const { user_id, collection_id, resource_id } = req.body
  const collection = await collectionController.createCollection({ user_id, collection_id, resource_id })
  res.status(201).json(collection)
})

app.use((err, req, res, next) => {
  if (err instanceof BizError) {
    req.log.warn({ errCode: err.code }, err.message);
    return res.status(err.statusCode).json({ err: err.message, code: err.code })
  }
  req.log.error({ errCode: 500 }, '未处理错误')
  res.status(500).json({ error: 'Internal server error', code: 'INTERNAL_ERROR' })
})

app.listen(3000, () => { 
  logger.info({ port: 3000 }, 'Server is running')
})

export default app
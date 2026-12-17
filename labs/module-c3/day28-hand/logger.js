import pino from 'pino'
import config from './config.js'

const logger = pino({
  level: config.level || 'info'
})

export default logger
import pg from 'pg'
import config from './config.js'

const db = new pg.Pool({
  host: 'localhost',
  port: 5432,
  user: config.user,
  password: config.password,
  database: config.database,
  max: 10
})

export default db
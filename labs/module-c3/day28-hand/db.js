import pg from 'pg'
const db = new pg.Pool({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'a123456',
  database: 'sandbox',
  max: 10
})

export default db
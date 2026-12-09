// 唯一的连接池：全应用共享这一个 pg.Pool
// 创建权在最外层，往下传（Day 29 依赖注入会正式讲为什么）
import pg from 'pg';

const pool = new pg.Pool({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'a123456',
  database: 'sandbox',
  max: 10,
});

export default pool;

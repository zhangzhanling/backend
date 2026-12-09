// 按你 pgAdmin 里的连接信息填写
module.exports = {
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'a123456',
  database: 'sandbox',
  // 池参数：实验 1 故意调小，便于观察
  max: 2,
};

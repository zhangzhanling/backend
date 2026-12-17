// config.js 顶部，读完 env 立刻验
const required = ['DB_PASSWORD'];
for (const key of required) {
  if (!process.env[key]) {
    // 抛错即启动失败：进程起不来，比"跑到一半炸在用户请求里"好一万倍
    throw new Error(`缺少必需环境变量 ${key}：请在 .env 或部署环境中配置数据库密码`);
  }
}

const config = {
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,          // 无默认值，靠上面的检查兜底
  database: process.env.DB_NAME || 'sandbox',
  level: process.env.LOG_LEVEL || 'info'
};

export default config
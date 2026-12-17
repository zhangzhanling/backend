import { createApp } from "../src/app";
import { seedProducts } from "../src/lib/seed";

/**
 * 种子脚本：npm run seed
 * 启动一个已注入 25 个价格各异商品的开发服务（内存存储，Ctrl+C 即清空）。
 */
const port = Number(process.env.PORT ?? 3000);
const base = `http://127.0.0.1:${port}`;

const app = createApp();
app.listen(port, async () => {
  await seedProducts(base);
  console.log(`✅ seed 完成：25 个商品已注入`);
  console.log(`   服务运行于 http://localhost:${port}（内存存储，Ctrl+C 停止即清空）`);
});

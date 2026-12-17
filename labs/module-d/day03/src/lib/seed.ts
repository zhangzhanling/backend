/**
 * 种子数据模块：scripts/seed.ts 与集成测试共用，避免各处手写 for 循环造数据。
 * 价格用确定性公式错开，方便肉眼排查分页/排序问题。
 */

export async function seedProducts(baseUrl: string, count = 25): Promise<void> {
  for (let i = 1; i <= count; i++) {
    const res = await fetch(`${baseUrl}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `seed-product-${String(i).padStart(2, "0")}`,
        price: Number((((i * 7919) % 2000) + 0.5).toFixed(2)),
        stock: (i * 37) % 100,
        tags: i % 2 === 0 ? ["seed", "even"] : ["seed"],
      }),
    });
    if (res.status !== 201) {
      throw new Error(`seed 第 ${i} 个商品失败：HTTP ${res.status} ${await res.text()}`);
    }
  }
}

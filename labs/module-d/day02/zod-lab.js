// 实验 B：zod 行为亲验（Day 2，模块 D）
// 运行：node labs/module-d/day02/zod-lab.js
// 任务：运行后逐项阅读输出；然后改最后一组（未知字段组），加上 .strict() 再跑一次，观察差异。

import { z } from 'zod'

const show = (label, result) => console.log(label, JSON.stringify(result, null, 2))

// 第 1 组：strict number vs coerce number
const strictSchema = z.object({ limit: z.number() })
const coerceSchema = z.object({ limit: z.coerce.number() })

show('1a. z.number() 收字符串 "20"：', strictSchema.safeParse({ limit: '20' }).error?.issues)
show('1b. z.coerce.number() 收字符串 "20"：', coerceSchema.safeParse({ limit: '20' }))
show('1c. z.coerce.number() 收 "abc"：', coerceSchema.safeParse({ limit: 'abc' }).error?.issues)

// 第 2 组：未知字段的默认行为
const createSchema = z.object({
  title: z.string().min(1),
  url: z.string().url().optional(),
})
const parsed = createSchema.safeParse({ title: 'x', url: 'https://a.b', isAdmin: true })
show('2. 未知字段 isAdmin 默认（strip）——parse 结果里还有 isAdmin 吗：', parsed)
console.log('   isAdmin 在解析结果里吗？', 'isAdmin' in parsed.data ? '在（危险）' : '不在（被静默丢弃）')

// 第 3 组：错误明细长什么样（details 数组的原料）
const detailSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
})
const bad = detailSchema.safeParse({ email: 'not-an-email', password: 'short' })
show('3. 多个字段错误的 issues 数组（前端 details 的原料）：', bad.error?.issues)

// 动手改这里：给 createSchema 加 .strict()，观察第 2 组的行为变化

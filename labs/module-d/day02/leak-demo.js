// 实验 C：出参泄露亲验（Day 2，模块 D）
// 运行：node labs/module-d/day02/leak-demo.js   （端口 3100）
// 任务：两个 curl 都跑一遍，对比输出差异，回答文件末尾的三个问题。

import express from 'express'

const app = express()

// 模拟数据库里的一行——注意这行里有什么
const userRow = {
  id: 1,
  email: 'learner@example.com',
  password_hash: '$argon2id$v=19$m=65536,t=3,p=4$fakehashfakehash',
  internal_risk_score: 87,
  balance: 150,
  created_at: '2026-12-10T02:00:00Z',
}

// 反面教材：整行直接吐（Q5 的镜像原理现场）
app.get('/users/:id/raw', (req, res) => {
  res.json(userRow)
})

// 正确姿势：白名单 serializer（Q5 的双保险之一）
function serializeUser(row) {
  return {
    id: row.id,
    email: row.email,
    createdAt: row.created_at,
  }
}
app.get('/users/:id/safe', (req, res) => {
  res.json(serializeUser(userRow))
})

app.listen(3100, () => console.log('leak-demo on http://localhost:3100'))

// 三个问题（答完写进你的 ENGINEERING_NOTES 或回复给我）：
// 1. /raw 的响应泄露了哪三个不该外露的字段？
// 2. /safe 用的是白名单（点名要）还是黑名单（点名不要）？为什么选它？
// 3. 如果只有 /raw 且已上线，攻击者拿到响应能做什么？

// 实验 A：JS 弱类型陷阱亲验（Day 2，模块 D）
// 运行：node labs/module-d/day02/type-trap.js
// 任务：先自己猜每个输出，再运行对照——猜错的地方用自己的话写结论。

const req = { body: { limit: '20' } } // 真实 HTTP 场景：JSON 里 "20" 是字符串

console.log('1. req.body.limit + 1 =', req.body.limit + 1, '| typeof:', typeof (req.body.limit + 1))

console.log('2. Number(req.body.limit) + 1 =', Number(req.body.limit) + 1)

console.log('3. req.body.limit * 1 =', req.body.limit * 1, '| typeof:', typeof (req.body.limit * 1))

// 为什么单测漏掉了它：
const testBody = { limit: 20 } // 测试里图省事传了数字
console.log('4. 测试传数字 20: limit + 1 =', testBody.limit + 1, '——和真实场景的差距在哪？')

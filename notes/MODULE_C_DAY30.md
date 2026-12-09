# 模块 C3 · Day 30：异常体系

## 今日安排

- 主线：错误分类 → 自定义错误类 → 统一错误中间件 → 状态码与错误码约定
- 靶子：app.js 里 `error.message === 'Balance is not enough' ? 402 : 500`

---

## Q1：字符串比对分类，雷在哪

**题目**：看这行错误分类代码：

```js
const status = error.message === 'Balance is not enough' ? 402 : 500;
```

三个问题：
1. Service 层想换个更友好的文案（比如"您的余额不足，请充值后再试"），会发生什么？
2. 如果两个不同错误**恰好同文案**（或同一错误在多处 throw，文案写岔了一个字符），分类会怎样？
3. 正确做法：分类依据应该是什么（提示：error 除了 message 还有什么可以带）？

**学员答**：待交。

**学员要求教师作答** → 补讲完成，学员复述 ✅：
- message 是最不稳定的东西：改文案=分类失配（余额不足变 500）；写岔字符=漏进 500；不同错误同文案=错误归并
- 本质：拿展示层数据当逻辑分支条件
- 正解：自定义错误类（BizError 携 statusCode + code 机器码），instanceof 判类型，message 降级为纯展示

## Q2：异常体系落地

**实现**：errors.js（BizError 携 statusCode+code；InsufficientBalanceError/ValidationError/NotFoundError 子类）；
service.js 三处 throw 换自定义错误（文案已中文化——分类零改动）；app.js 删 try/catch + 字符串比对，
改 4 参错误中间件（BizError 按 statusCode 输出；未知错误 500 固定文案、细节只进日志）；
测试断言从文案正则改为 instanceof + code。
**学员中途自改暴露的雷**：`import Error from './errors'`——遮蔽全局 Error 类，已纠。
**验证**：单测 4/4 绿；冒烟四条路径（201/402 友好文案/400/404）全对。
**焊点**：测试断言挂类型和机器码，不挂文案——文案随便改，测试不动。
**状态**：✅ Day 30 完成。

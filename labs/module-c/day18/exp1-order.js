// 实验 1：Q1 / Q2 预测验证
// 运行：node labs/module-c/day18/exp1-order.js
// 纪律：先手写预测，再运行对比；不要先偷看输出。

console.log('--- 场景 Q1 ---');
console.log('1');
setTimeout(() => console.log('2'), 0);
Promise.resolve().then(() => console.log('3'));
process.nextTick(() => console.log('4'));
console.log('5');

setTimeout(() => {
  console.log('--- 场景 Q2 ---');
  console.log('1');
  setTimeout(() => {
    console.log('2');
    Promise.resolve().then(() => console.log('3'));
  }, 0);
  Promise.resolve().then(() => {
    console.log('4');
    setTimeout(() => console.log('5'), 0);
  });
  console.log('6');
}, 50);

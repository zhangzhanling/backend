// 实验 2：nextTick 饿死 vs setImmediate 让路实测
// 纪律：先预测再跑（并发我批准）。
//   场景一（nextTick 自旋 + 0ms 定时器）：timer 打印的时间戳 ≈ 多少 ms？
//   场景二（setImmediate 自旋 + 0ms 定时器）：timer 打印的时间戳 ≈ 多少 ms？

const SPIN = 500_000;

// ---------- 场景一 ----------
console.log('--- 场景一：nextTick 自旋 ---');
const t1 = Date.now();
setTimeout(() => console.log(`[timer] 自旋开始后 ${Date.now() - t1}ms 才执行`), 0);
let n1 = 0;
(function spin() {
  if (++n1 < SPIN) process.nextTick(spin);
  else console.log(`[spin] nextTick 自旋 ${n1} 次，用时 ${Date.now() - t1}ms`);
})();

// ---------- 场景二（等场景一彻底结束后启动） ----------
setTimeout(() => {
  console.log('--- 场景二：setImmediate 自旋 ---');
  const t2 = Date.now();
  setTimeout(() => console.log(`[timer] 自旋开始后 ${Date.now() - t2}ms 才执行`), 0);
  let n2 = 0;
  (function spin() {
    if (++n2 < SPIN) setImmediate(spin);
    else console.log(`[spin] setImmediate 自旋 ${n2} 次，用时 ${Date.now() - t2}ms`);
  })();
}, 500);

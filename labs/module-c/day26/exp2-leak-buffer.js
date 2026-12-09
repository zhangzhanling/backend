// 实验：堆快照实战（修复版）——载荷换成 Buffer，泄漏可被测量
// 背景：'x'.repeat(1MB) 的大字符串在 Node 24 里不进 V8 托管堆（heapUsed/快照都看不见）
//       Buffer.alloc 的 backing store 计入 external/arrayBuffers，必现。
// 运行：node labs/module-c/day26/exp2-leak-buffer.js（约 30 秒）
// 产物：snap2-early.heapsnapshot（第 3 轮）、snap2-late.heapsnapshot（第 15 轮）

import v8 from 'node:v8';
import { EventEmitter } from 'node:events';

const feed = new EventEmitter();
let round = 0;

// 每 2 秒"泄漏"一轮：加一个永不摘除的监听，闭包里抓着 1MB Buffer
const timer = setInterval(() => {
  round++;
  const junk = Buffer.alloc(1024 * 1024); // 1MB，external/arrayBuffers 可见
  feed.on('update', () => junk.length);   // 闭包抓住 junk，从不 off
  const m = process.memoryUsage();
  console.log(`第 ${String(round).padStart(2)} 轮  heapUsed=${(m.heapUsed / 1048576).toFixed(1)}MB  rss=${(m.rss / 1048576).toFixed(0)}MB  external=${(m.external / 1048576).toFixed(0)}MB  arrayBuffers=${(m.arrayBuffers / 1048576).toFixed(0)}MB  listeners=${feed.listenerCount('update')}`);
  if (round === 3) v8.writeHeapSnapshot('snap2-early.heapsnapshot');
  if (round === 15) {
    v8.writeHeapSnapshot('snap2-late.heapsnapshot');
    clearInterval(timer);
    console.log('\n完成。用 DevTools（F12 → Memory → Load）打开两份快照对比。');
  }
}, 2000);

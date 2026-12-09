// 实验：亲手抓一次堆快照，看泄漏在快照里长什么样
// 运行：node labs/module-c/day26/exp1-leak-snapshot.js（约 30 秒）
// 产物：snap-early.heapsnapshot（第 3 轮）、snap-late.heapsnapshot（第 15 轮）
// 读图：Chrome/Edge → F12 → Memory 面板 → 左上角 Load 打开快照

import v8 from 'node:v8';
import { EventEmitter } from 'node:events';

const feed = new EventEmitter();
let round = 0;

// 每 2 秒"泄漏"一轮：加一个永不摘除的监听，闭包里抓着 1MB 字符串
const timer = setInterval(() => {
  round++;
  const junk = 'x'.repeat(1024 * 1024); // 1MB
  feed.on('update', () => junk.length);  // 闭包抓住 junk，从不 off
  const m = process.memoryUsage();
  console.log(`第 ${String(round).padStart(2)} 轮  heapUsed=${(m.heapUsed / 1048576).toFixed(1)}MB  rss=${(m.rss / 1048576).toFixed(0)}MB  listeners=${feed.listenerCount('update')}`);
  if (round === 3) v8.writeHeapSnapshot('snap-early.heapsnapshot');
  if (round === 15) {
    v8.writeHeapSnapshot('snap-late.heapsnapshot');
    clearInterval(timer);
    console.log('\n完成。用 Chrome/Edge DevTools（F12 → Memory → Load）打开两份快照对比。');
  }
}, 2000);

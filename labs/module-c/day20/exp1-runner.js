// 实验 1：顺序铁律验证——变体 A/B 各跑 20 次统计
// 纪律：先把预测发给我，批准后跑。
//   预测 1：变体 A 的 20 次输出是什么分布？
//   预测 2：变体 B 的 20 次输出是什么分布？

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

function tally(name) {
  const file = fileURLToPath(new URL(name, import.meta.url));
  const counts = {};
  for (let i = 0; i < 20; i++) {
    const out = spawnSync(process.execPath, [file], { encoding: 'utf8' }).stdout.trim();
    const key = out.replace(/\s+/g, ' ');
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

console.log('变体 A ×20：', tally('variant-a.js'));
console.log('变体 B ×20：', tally('variant-b.js'));

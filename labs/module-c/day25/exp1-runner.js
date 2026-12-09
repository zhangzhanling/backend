// 实验 1 runner：两个场景各起一个独立进程（rss 读数互不污染）
// 运行：node labs/module-c/day25/exp1-runner.js
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('./exp1-backpressure.js', import.meta.url));

for (const mode of ['raw', 'pipeline']) {
  console.log(`--- 场景：${mode} ---`);
  const r = spawnSync(process.execPath, [file, mode], { encoding: 'utf8' });
  const lines = r.stdout.trim().split('\n');
  // 只打关键行：前 2 行采样 + 完成行 + 峰值行；异常则全打
  if (r.stderr) { console.error(r.stderr); }
  console.log(lines.filter(l => l.includes('★') || l.startsWith('完成')).join('\n'));
}

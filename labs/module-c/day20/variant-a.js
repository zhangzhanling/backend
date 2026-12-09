// 变体 A：I/O 回调内注册 setTimeout 0 vs setImmediate
import fs from 'node:fs';
fs.readFile(new URL(import.meta.url), () => {
  setTimeout(() => console.log('timeout'), 0);
  setImmediate(() => console.log('immediate'));
});

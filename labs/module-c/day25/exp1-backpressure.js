// 实验：背压的内存曲线——单场景版（由 exp1-runner.js 以独立进程分别拉起）
// 用法：node exp1-backpressure.js raw       （无背压手写版）
//       node exp1-backpressure.js pipeline  （pipeline 版）
// 注意：Windows 定时器粒度 ~15.6ms，SINK_DELAY=2 实际每块约 15.6ms

import { Readable, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const CHUNK = 64 * 1024;
const TOTAL = 2000; // 2000 × 64KB = 128MB 逻辑数据
const SINK_DELAY = 2; // 名义 2ms；Windows 实际 ~15.6ms/块
const MODE = process.argv[2]; // 'raw' | 'pipeline'

async function* generate() {
  for (let i = 0; i < TOTAL; i++) {
    yield Buffer.alloc(CHUNK);
  }
}

function makeSource() {
  // 显式字节模式：highWaterMark 以字节计（Readable.from 默认 objectMode，会按"16 个对象"算）
  return Readable.from(generate(), { objectMode: false, highWaterMark: CHUNK });
}

function makeSlowSink(counter, peak) {
  return new Writable({
    highWaterMark: 16 * 1024, // 接收端窗口 16KB，一块 64KB 就会触发背压信号
    write(chunk, enc, cb) {
      counter.n++;
      peak.buffer = Math.max(peak.buffer, this.writableLength);
      setTimeout(cb, SINK_DELAY); // 纯回调式
    }
  });
}

const source = makeSource();
const counter = { n: 0 };
const peak = { rss: 0, buffer: 0 };
const sink = makeSlowSink(counter, peak);
source.on('error', e => console.error('source 出错:', e.message));
sink.on('error', e => console.error('sink 出错:', e.message));

const t0 = Date.now();
const timer = setInterval(() => {
  const m = process.memoryUsage();
  peak.rss = Math.max(peak.rss, m.rss);
  console.log(`${Date.now() - t0}ms  rss=${(m.rss / 1048576).toFixed(0)}MB  接收端缓冲=${(sink.writableLength / 1024).toFixed(0)}KB  已消费=${counter.n}/${TOTAL}`);
}, 100);

const done = () => {
  clearInterval(timer);
  console.log(`完成，总耗时 ${Date.now() - t0}ms`);
  console.log(`★峰值 rss=${(peak.rss / 1048576).toFixed(0)}MB  ★峰值缓冲=${(peak.buffer / 1024).toFixed(0)}KB  模式=${MODE}`);
};

if (MODE === 'pipeline') {
  await pipeline(source, sink);
  done();
} else {
  source.on('data', chunk => { sink.write(chunk); }); // 故意无背压：不 pause
  source.on('end', () => sink.end());
  await new Promise(r => sink.on('finish', r));
  done();
}

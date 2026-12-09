// 变体 B：主模块直接注册 setTimeout 0 vs setImmediate
setTimeout(() => console.log('timeout'), 0);
setImmediate(() => console.log('immediate'));

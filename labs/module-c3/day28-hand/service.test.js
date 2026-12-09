// Day 29：构造器注入的回报——不碰数据库的单元测试
// 运行：node --test service.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import CollectionService from './service.js';
import { InsufficientBalanceError, NotFoundError } from './errors.js';

// ---- Fakes：测试专用替身，行为由测试控制 ----

// 假连接：query 只记录调用，不做任何事
function makeFakeClient(calls) {
  return {
    query: async (sql, params) => { calls.push({ sql, params }); return { rows: [], rowCount: 0 }; },
    release: () => { calls.push({ sql: 'RELEASE' }); },
  };
}

// 假池：connect 给假连接
function makeFakePool(calls) {
  return { connect: async () => makeFakeClient(calls) };
}

// 假 Repository：余额可调、insertItem 结果可调、记录调用次数
function makeFakeRepository({ balance, insertRowCount }) {
  return {
    deductCalls: 0,
    async getBalance() { return balance === null ? undefined : { balance }; },
    async insertItem() { return insertRowCount; },
    async deduct() { this.deductCalls++; return []; },
  };
}

// 每个用例独立造一套 Fake，互不污染
function setup({ balance, insertRowCount }) {
  const calls = [];
  const repo = makeFakeRepository({ balance, insertRowCount });
  const service = new CollectionService(makeFakePool(calls), repo);
  return { calls, repo, service };
}

test('余额充足：正常收藏，deduct 扣 10', async () => {
  const { repo, service } = setup({ balance: 150, insertRowCount: 1 });
  const result = await service.createCollection({ collection_id: 1, user_id: 1, resource_id: 900 });
  assert.equal(result.success, true);
  assert.equal(repo.deductCalls, 1, 'deduct 应被调用一次');
});

test('余额不足：抛 InsufficientBalanceError，且 deduct 零调用', async () => {
  const { repo, service } = setup({ balance: 5, insertRowCount: 1 });
  // 断言挂在类型和机器码上，不挂文案——文案随便改，测试不动
  await assert.rejects(
    () => service.createCollection({ collection_id: 1, user_id: 1, resource_id: 900 }),
    (err) => {
      assert.ok(err instanceof InsufficientBalanceError);
      assert.equal(err.statusCode, 402);
      assert.equal(err.code, 'INSUFFICIENT_BALANCE');
      return true;
    }
  );
  assert.equal(repo.deductCalls, 0, '余额不足绝不允许扣钱');
});

test('重复收藏：返回已收藏，deduct 零调用', async () => {
  const { repo, service } = setup({ balance: 150, insertRowCount: 0 });
  const result = await service.createCollection({ collection_id: 1, user_id: 1, resource_id: 900 });
  assert.equal(result.message, 'Already collected, no charge');
  assert.equal(repo.deductCalls, 0, '重复收藏不重复扣费');
});

test('用户不存在：抛 NotFoundError', async () => {
  const { service } = setup({ balance: null, insertRowCount: 1 });
  await assert.rejects(
    () => service.createCollection({ collection_id: 1, user_id: 999, resource_id: 900 }),
    (err) => {
      assert.ok(err instanceof NotFoundError);
      assert.equal(err.statusCode, 404);
      return true;
    }
  );
});

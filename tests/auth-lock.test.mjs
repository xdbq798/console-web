import assert from 'node:assert/strict';
import test from 'node:test';
import { IDBFactory } from 'fake-indexeddb';
import { loadSessionLock } from './helpers/auth-lock.mjs';

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function database(factory) {
  return new Promise((resolve, reject) => {
    const request = factory.open('console-auth-coordination', 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore('locks', { keyPath: 'name' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function putLease(db, lease) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('locks', 'readwrite');
    transaction.objectStore('locks').put(lease);
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error);
  });
}

test('无 Web Locks 时，独立标签页通过 IndexedDB 串行执行会话操作', async () => {
  const factory = new IDBFactory();
  const first = await loadSessionLock({}, factory);
  const second = await loadSessionLock({}, factory);
  let concurrent = 0;
  let maximum = 0;
  const action = async signal => {
    assert.equal(signal.aborted, false);
    maximum = Math.max(maximum, ++concurrent);
    await delay(10);
    concurrent--;
    return 'done';
  };
  assert.deepEqual(
    await Promise.all([
      first.withSessionLock(action),
      second.withSessionLock(action)
    ]),
    ['done', 'done']
  );
  assert.equal(maximum, 1);
});

test('会话请求失败释放锁，下一标签页可继续操作', async () => {
  const factory = new IDBFactory();
  const first = await loadSessionLock({}, factory);
  const second = await loadSessionLock({}, factory);
  await assert.rejects(
    first.withSessionLock(async () => {
      throw new Error('network unavailable');
    }),
    /network unavailable/
  );
  assert.equal(
    await second.withSessionLock(async () => 'recovered'),
    'recovered'
  );
});

test('关闭标签页留下的过期租约能够恢复', async () => {
  const factory = new IDBFactory();
  const db = await database(factory);
  await putLease(db, {
    name: 'console-auth-session',
    owner: 'closed-tab',
    expiresAt: Date.now() - 1
  });
  db.close();
  const { withSessionLock } = await loadSessionLock({}, factory);
  assert.equal(await withSessionLock(async () => 'recovered'), 'recovered');
});

test('失去租约的标签页拒绝迟到结果，不删除新持有者的锁', async () => {
  const factory = new IDBFactory();
  const db = await database(factory);
  const { withSessionLock } = await loadSessionLock({}, factory);
  const successor = {
    name: 'console-auth-session',
    owner: 'successor',
    expiresAt: Date.now() + 60_000
  };
  await assert.rejects(
    withSessionLock(async () => {
      await putLease(db, successor);
      return 'late-result';
    }),
    /Session lock lost/
  );
  const stored = await new Promise(resolve => {
    const request = db
      .transaction('locks')
      .objectStore('locks')
      .get('console-auth-session');
    request.onsuccess = () => resolve(request.result);
  });
  assert.deepEqual(stored, successor);
  db.close();
});

test('协调存储不可用时拒绝操作，不绕过跨标签页保护', async () => {
  const { withSessionLock } = await loadSessionLock({}, null);
  let called = false;
  await assert.rejects(
    withSessionLock(async () => {
      called = true;
    })
  );
  assert.equal(called, false);
});

test('数据库打开被阻塞时拒绝操作，并关闭迟到的连接', async () => {
  const request = {};
  const { withSessionLock } = await loadSessionLock(
    {},
    { open: () => request }
  );
  let called = false;
  const operation = withSessionLock(async () => {
    called = true;
  });
  const rejected = assert.rejects(
    operation,
    /Session coordination unavailable/
  );
  request.onblocked();
  await rejected;
  let closed = false;
  request.result = {
    close: () => {
      closed = true;
    }
  };
  request.onsuccess();
  assert.equal(called, false);
  assert.equal(closed, true);
});

test('会话请求超时通过 AbortSignal 结束并释放 Web Lock', async context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const { withSessionLock } = await loadSessionLock({
    locks: { request: (_name, _options, action) => action() }
  });
  const operation = withSessionLock(
    signal =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason));
      })
  );
  const rejected = assert.rejects(operation, { name: 'TimeoutError' });
  context.mock.timers.tick(15_000);
  await rejected;
});

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = (
  await readFile(
    new URL('../src/components/AuthorizationRefresh.tsx', import.meta.url),
    'utf8'
  )
).replace(/^import .*;\n/gm, '');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022
  }
});
let moduleId = 0;
async function mountRefresh() {
  const actions = [];
  const requests = [];
  const window = new EventTarget();
  const document = new EventTarget();
  document.visibilityState = 'visible';
  window.setInterval = () => 1;
  window.clearInterval = () => {};
  window.location = { replace: () => {} };
  let cleanup;
  const id = ++moduleId;
  globalThis.__authorizationRefreshMocks ??= {};
  globalThis.__authorizationRefreshMocks[id] = {
    window,
    document,
    getCurrentUser: () => new Promise(resolve => requests.push(resolve)),
    useAppDispatch: () => value => actions.push(value),
    saveUserInfoByAmount: value => value,
    clearAllStorage: () => {},
    HttpError: class extends Error {},
    useEffect: callback => {
      cleanup = callback();
    }
  };
  const prolog = `const { window, document, getCurrentUser, useAppDispatch, saveUserInfoByAmount, clearAllStorage, HttpError, useEffect } = globalThis.__authorizationRefreshMocks[${id}];\n`;
  const { default: AuthorizationRefresh } = await import(
    `data:text/javascript;base64,${Buffer.from(prolog + outputText).toString('base64')}`
  );
  AuthorizationRefresh();
  return { window, document, requests, actions, cleanup };
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test('授权变更发生在查询期间时，丢弃旧结果并再次查询', async () => {
  const view = await mountRefresh();
  try {
    view.window.dispatchEvent(new Event('focus'));
    view.window.dispatchEvent(new Event('authorization-invalidated'));
    assert.equal(view.requests.length, 1);
    view.requests[0]({ capabilities: ['api:user:delete'] });
    await settle();
    assert.deepEqual(view.actions, []);
    assert.equal(view.requests.length, 2);
    view.requests[1]({ capabilities: [] });
    await settle();
    assert.deepEqual(view.actions, [{ capabilities: [] }]);
  } finally {
    view.cleanup();
  }
});

test('隐藏窗口在恢复时同步权限，卸载后停止处理事件', async () => {
  const view = await mountRefresh();
  view.document.visibilityState = 'hidden';
  view.window.dispatchEvent(new Event('authorization-invalidated'));
  assert.equal(view.requests.length, 0);
  view.document.visibilityState = 'visible';
  view.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(view.requests.length, 1);
  view.cleanup();
  view.requests[0]({ capabilities: [] });
  await settle();
  assert.deepEqual(view.actions, []);
  view.window.dispatchEvent(new Event('authorization-invalidated'));
  assert.equal(view.requests.length, 1);
});

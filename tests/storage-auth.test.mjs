import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(
  new URL('../src/utils/storage.ts', import.meta.url),
  'utf8'
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022
  }
});
let moduleId = 0;
const storage = initial => {
  const data = new Map(Object.entries(initial));
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
    data
  };
};
async function loadStorage(initial = {}) {
  const localStorage = storage(initial);
  const sessionStorage = storage(initial);
  const window = new EventTarget();
  let redirects = 0;
  window.location = { replace: () => redirects++ };
  const id = ++moduleId;
  globalThis.__storageAuthMocks ??= {};
  globalThis.__storageAuthMocks[id] = {
    localStorage,
    sessionStorage,
    window,
    crypto: globalThis.crypto
  };
  const prolog = `const { localStorage, sessionStorage, window, crypto } = globalThis.__storageAuthMocks[${id}];\n`;
  const mod = await import(
    `data:text/javascript;base64,${Buffer.from(prolog + outputText).toString('base64')}`
  );
  return {
    ...mod,
    localStorage,
    sessionStorage,
    window,
    redirects: () => redirects
  };
}

test('升级删除历史 token 和明文密码，访问 token 只存于内存', async () => {
  const view = await loadStorage({
    access_token: 'legacy',
    token_type: 'Bearer',
    rememberMe: JSON.stringify({ password: 'plaintext' }),
    themeMode: 'dark',
    locale: 'zh-CN'
  });
  for (const store of [view.localStorage, view.sessionStorage]) {
    for (const key of ['access_token', 'token_type', 'rememberMe'])
      assert.equal(store.getItem(key), null);
  }
  view.setToken('memory-only');
  assert.equal(view.getToken(), 'memory-only');
  assert.equal(view.localStorage.getItem('access_token'), null);
  assert.equal(view.sessionStorage.getItem('access_token'), null);
  view.setStorage('rememberMe', { password: 'new-plaintext' });
  assert.equal(view.localStorage.getItem('rememberMe'), null);
  view.clearAllStorage();
  assert.equal(view.getToken(), null);
  assert.equal(view.localStorage.getItem('themeMode'), 'dark');
  assert.equal(view.localStorage.getItem('locale'), 'zh-CN');
  assert.equal(view.isAuthSuspended(), true);
  const event = JSON.parse(view.localStorage.getItem('auth_event'));
  assert.deepEqual(Object.keys(event).sort(), ['nonce', 'type']);
});

test('跨标签页退出清空内存并使在途请求失效', async () => {
  const view = await loadStorage();
  view.setToken('old');
  const generation = view.getAuthGeneration();
  let ended = 0;
  view.window.addEventListener('session-ended', () => ended++);
  const event = new Event('storage');
  Object.assign(event, { key: 'auth_event', newValue: '{"type":"logout"}' });
  view.window.dispatchEvent(event);
  assert.equal(view.getToken(), null);
  assert.equal(view.getAuthGeneration(), generation + 1);
  assert.equal(view.isAuthSuspended(), true);
  assert.equal(view.redirects(), 1);
  assert.equal(ended, 1);
  view.setToken('explicit-new-login');
  assert.equal(view.isAuthSuspended(), false);
});

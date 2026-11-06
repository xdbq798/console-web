import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
import { loadSessionLock } from './helpers/auth-lock.mjs';
import { loadRequestStream } from './helpers/request-stream.mjs';
import { IDBFactory } from 'fake-indexeddb';

let moduleId = 0;
const source = (
  await readFile(new URL('../src/utils/http.ts', import.meta.url), 'utf8')
).replace(/^import\s[\s\S]*?;\n/gm, '');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022
  }
});

async function loadHttp(fetchMock, initialToken = 'old', coordination = {}) {
  const events = [];
  const errors = [];
  let token = initialToken;
  let generation = 0;
  let suspended = false;
  const id = ++moduleId;
  const navigator = coordination.navigator ?? {
    locks: { request: (_name, _options, action) => action() }
  };
  const { withSessionLock } = await loadSessionLock(
    navigator,
    coordination.indexedDB
  );
  globalThis.__rbacHttpMocks ??= {};
  globalThis.__rbacHttpMocks[id] = {
    API_PREFIX: '/api',
    navigator,
    withSessionLock,
    getAuthGeneration: () => generation,
    isAuthSuspended: () => suspended,
    getToken: () => token,
    setToken: value => {
      token = value;
    },
    clearAllStorage: () => {
      token = null;
      generation++;
      suspended = true;
    },
    message: { error: value => errors.push(value), loading: () => () => {} },
    fetch: fetchMock,
    window: {
      dispatchEvent: event => events.push(event.type),
      location: { replace: () => {} }
    }
  };
  const prolog = `const {API_PREFIX,getToken,setToken,clearAllStorage,getAuthGeneration,isAuthSuspended,message,fetch,window,withSessionLock}=globalThis.__rbacHttpMocks[${id}];\n`;
  const module = await import(
    `data:text/javascript;base64,${Buffer.from(prolog + outputText).toString('base64')}`
  );
  return {
    ...module,
    events,
    errors,
    mocks: globalThis.__rbacHttpMocks[id],
    getToken: () => token
  };
}

const response = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });

test('聊天流复用登录凭证，并且只在响应开始前刷新一次', async () => {
  let refreshes = 0;
  const controller = new AbortController();
  const { http } = await loadHttp(async (url, options) => {
    if (url === '/api/auth/refresh') {
      refreshes++;
      return response(200, { access_token: 'new' });
    }
    assert.equal(options.signal, controller.signal);
    assert.equal(options.headers.get('Accept'), 'text/event-stream');
    return options.headers.get('Authorization') === 'Bearer new'
      ? new Response('event: done\ndata: {}\n\n', {
          headers: { 'content-type': 'text/event-stream' }
        })
      : response(401, { detail: 'Expired' });
  });
  const { requestStream } = await loadRequestStream(http);
  const result = await requestStream('/v1/chat/stream', {
    body: { messages: [] },
    signal: controller.signal,
    onEvent: ({ event, data }) =>
      event === 'done' ? JSON.parse(data) : undefined
  });
  assert.deepEqual(result, {});
  assert.equal(refreshes, 1);
});

test('聊天限流保留 HTTP 状态和后端原因，不触发令牌刷新', async () => {
  const { http } = await loadHttp(async () =>
    response(429, { detail: 'AI 服务繁忙，请稍后再试' })
  );
  const { requestStream } = await loadRequestStream(http);
  await assert.rejects(
    requestStream('/v1/chat/stream', { body: {}, onEvent: () => {} }),
    {
      status: 429,
      message: 'AI 服务繁忙，请稍后再试'
    }
  );
});

test('并发过期请求共享一次刷新并分别重试', async () => {
  let refreshes = 0;
  let requests = 0;
  const { http } = await loadHttp(async (url, options) => {
    if (url === '/api/auth/refresh') {
      refreshes++;
      await new Promise(resolve => setTimeout(resolve, 5));
      return response(200, { access_token: 'new' });
    }
    requests++;
    return options.headers.get('Authorization') === 'Bearer new'
      ? response(200, { ok: true })
      : response(401, {});
  });
  assert.deepEqual(
    await Promise.all([http.get('/v1/user/list'), http.get('/v1/role/list')]),
    [{ ok: true }, { ok: true }]
  );
  assert.equal(refreshes, 1);
  assert.equal(requests, 4);
});

test('刷新失败时所有等待请求结束，不会挂起', async () => {
  const { http } = await loadHttp(async url => {
    if (url === '/api/auth/refresh') {
      await new Promise(resolve => setTimeout(resolve, 5));
      return response(401, { detail: 'Session expired' });
    }
    return response(401, {});
  });
  const results = await Promise.allSettled([
    http.get('/v1/user/list'),
    http.get('/v1/role/list')
  ]);
  assert.ok(
    results.every(
      result => result.status === 'rejected' && result.reason.status === 401
    )
  );
});

test('重试仍被拒绝时不重复刷新', async () => {
  let refreshes = 0;
  const { http } = await loadHttp(async url => {
    if (url === '/api/auth/refresh') {
      refreshes++;
      return response(200, { access_token: 'new' });
    }
    return response(401, { detail: 'Revoked token' });
  });
  await assert.rejects(http.get('/v1/user/list'), { status: 401 });
  assert.equal(refreshes, 1);
});

test('权限拒绝保留后端原因并触发权限刷新', async () => {
  const { http, events, errors } = await loadHttp(async () =>
    response(403, { detail: '不能授予超出自身范围的权限' })
  );
  await assert.rejects(http.put('/v1/user/2/roles', {}), {
    status: 403,
    message: '不能授予超出自身范围的权限'
  });
  assert.deepEqual(events, ['authorization-invalidated']);
  assert.equal(errors.length, 1);
  await assert.rejects(
    http.get('/v1/self/current', undefined, { handleError: false }),
    { status: 403 }
  );
  assert.equal(events.length, 1);
  assert.equal(errors.length, 1);
});

test('使用中的对象被拒绝删除时保留关联数量和提示', async () => {
  const detail = {
    code: 'permission_in_use',
    role_count: 3,
    message: '该权限已关联 3 个角色，请先解除关联后再删除'
  };
  const { http, events, errors } = await loadHttp(async () =>
    response(409, { detail })
  );
  await assert.rejects(http.delete('/v1/permission/2/remove'), error => {
    assert.equal(error.status, 409);
    assert.equal(error.message, detail.message);
    assert.deepEqual(error.details, detail);
    return true;
  });
  assert.deepEqual(events, []);
  assert.deepEqual(errors, [detail.message]);
});

test('解除关联、停用和删除成功后立即触发权限同步', async () => {
  const { http, events } = await loadHttp(async () =>
    response(200, { detail: 'ok' })
  );
  await http.put('/v1/role/2/permissions', { permission_ids: [] });
  await http.put('/v1/user/3/roles', { role_ids: [] });
  await http.post('/v1/user/3/remove-roles', { role_ids: [2] });
  await http.put('/v1/role/2/update', { is_active: false });
  await http.delete('/v1/role/2/remove');
  await http.delete('/v1/permission/2/remove');
  assert.deepEqual(events, Array(6).fill('authorization-invalidated'));
  await http.get('/v1/role/list');
  await http.get('/v1/self/current');
  assert.equal(events.length, 6);
});

test('页面重载从 HttpOnly Cookie 恢复，共享一次初始化请求', async () => {
  let refreshes = 0;
  const { ensureSession, getToken } = await loadHttp(async (url, options) => {
    assert.equal(url, '/api/auth/refresh');
    assert.equal(options.method, 'POST');
    assert.equal(options.credentials, 'same-origin');
    refreshes++;
    await new Promise(resolve => setTimeout(resolve, 5));
    return response(200, { access_token: 'restored' });
  }, null);
  assert.deepEqual(await Promise.all([ensureSession(), ensureSession()]), [
    'restored',
    'restored'
  ]);
  assert.equal(getToken(), 'restored');
  assert.equal(refreshes, 1);
});

test('退出丢弃迟到的刷新 token，并在刷新完成后撤销服务端会话', async () => {
  const calls = [];
  let finishRefresh;
  const view = await loadHttp(async url => {
    calls.push(url);
    if (url.endsWith('/refresh'))
      return new Promise(resolve => {
        finishRefresh = resolve;
      });
    return response(200, {});
  }, null);
  const refreshing = view.ensureSession();
  const rejected = assert.rejects(refreshing, { status: 401 });
  const exiting = view.logoutSession();
  assert.equal(view.getToken(), null);
  assert.deepEqual(calls, ['/api/auth/refresh']);
  finishRefresh(response(200, { access_token: 'late-token' }));
  await rejected;
  await exiting;
  assert.deepEqual(calls, ['/api/auth/refresh', '/api/auth/logout']);
  assert.equal(view.getToken(), null);
  await assert.rejects(view.ensureSession(), { status: 401 });
});

test('服务端退出失败仍清除本地凭证，阻止 Cookie 自动恢复', async () => {
  let requests = 0;
  const view = await loadHttp(async (url, options) => {
    requests++;
    assert.equal(url, '/api/auth/logout');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, 'Bearer old');
    return response(503, { detail: 'unavailable' });
  });
  await assert.rejects(view.logoutSession(), { status: 503 });
  assert.equal(view.getToken(), null);
  await assert.rejects(view.ensureSession(), { status: 401 });
  assert.equal(requests, 1);
});

test('多个标签页使用同一 Web Lock 串行刷新 Cookie', async () => {
  let tail = Promise.resolve();
  let simultaneous = 0;
  let maximum = 0;
  const locks = {
    request: (name, _options, action) => {
      assert.equal(name, 'console-auth-session');
      const result = tail.then(action);
      tail = result.catch(() => {});
      return result;
    }
  };
  const fetchMock = async () => {
    simultaneous++;
    maximum = Math.max(maximum, simultaneous);
    await new Promise(resolve => setTimeout(resolve, 5));
    simultaneous--;
    return response(200, { access_token: 'new' });
  };
  const first = await loadHttp(fetchMock, null);
  const second = await loadHttp(fetchMock, null);
  first.mocks.navigator.locks = locks;
  second.mocks.navigator.locks = locks;
  await Promise.all([first.ensureSession(), second.ensureSession()]);
  assert.equal(maximum, 1);
});

test('较慢旧请求的 401 使用已有新令牌重试，不再次轮换', async () => {
  let finishSlowRequest;
  let refreshes = 0;
  const view = await loadHttp(async (url, options) => {
    if (url === '/api/auth/refresh') {
      refreshes++;
      return response(200, { access_token: 'new' });
    }
    if (options.headers.get('Authorization') === 'Bearer new')
      return response(200, { ok: true });
    if (url.endsWith('/slow'))
      return new Promise(resolve => {
        finishSlowRequest = resolve;
      });
    return response(401, {});
  });
  const fast = view.http.get('/v1/fast');
  const slow = view.http.get('/v1/slow');
  await fast;
  finishSlowRequest(response(401, {}));
  assert.deepEqual(await slow, { ok: true });
  assert.equal(refreshes, 1);
});

test('IndexedDB 回退协调多个标签页的刷新与登录，所有会话操作带 CSRF 保护', async () => {
  const factory = new IDBFactory();
  let active = 0;
  let maximum = 0;
  const fetchMock = async (_url, options) => {
    assert.equal(new Headers(options.headers).get('X-CSRF-Protection'), '1');
    assert.equal(options.method, 'POST');
    assert.ok(options.signal instanceof AbortSignal);
    maximum = Math.max(maximum, ++active);
    await new Promise(resolve => setTimeout(resolve, 5));
    active--;
    return response(200, { access_token: 'new' });
  };
  const coordination = { navigator: {}, indexedDB: factory };
  const first = await loadHttp(fetchMock, null, coordination);
  const second = await loadHttp(fetchMock, null, coordination);
  await Promise.all([
    first.ensureSession(),
    second.http.post('/auth/login', {
      email: 'test@example.com',
      password: 'unused'
    })
  ]);
  assert.equal(maximum, 1);
});

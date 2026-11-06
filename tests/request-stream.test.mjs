import assert from 'node:assert/strict';
import test from 'node:test';
import { loadRequestStream } from './helpers/request-stream.mjs';

function response(text, fragmentSize = 1, cancelled = () => {}) {
  const bytes = new TextEncoder().encode(text);
  let offset = 0;
  return new Response(
    new ReadableStream({
      pull(controller) {
        if (offset >= bytes.length) {
          controller.close();
          return;
        }
        controller.enqueue(bytes.slice(offset, offset + fragmentSize));
        offset += fragmentSize;
      },
      cancel: cancelled
    }),
    { headers: { 'content-type': 'text/event-stream; charset=utf-8' } }
  );
}

test('GET 流式请求传递查询参数、请求头及取消信号，并支持纯文本事件', async () => {
  const controller = new AbortController();
  const events = [];
  const { requestStream } = await loadRequestStream({
    get: async (url, params, options) => {
      assert.equal(url, '/v1/task/stream');
      assert.deepEqual(params, { task_id: 42 });
      assert.equal(options.signal, controller.signal);
      assert.equal(options.headers.get('Accept'), 'text/event-stream');
      assert.equal(options.headers.get('X-Request-Id'), 'test');
      assert.equal(options.isStreaming, true);
      assert.equal(options.handleError, false);
      return response('data: 中文🙂\n\nevent: end\ndata: 完成\n\n');
    }
  });
  const result = await requestStream('/v1/task/stream', {
    method: 'GET',
    params: { task_id: 42 },
    headers: { Accept: 'application/json', 'X-Request-Id': 'test' },
    signal: controller.signal,
    onEvent: event => {
      events.push(event);
      if (event.event === 'end') return event.data;
    }
  });
  assert.equal(result, '完成');
  assert.deepEqual(events, [
    { event: 'message', data: '中文🙂' },
    { event: 'end', data: '完成' }
  ]);
});

test('混合换行、分片 CRLF、多行 data、空 data 和心跳遵循 SSE 规则', async () => {
  const text =
    ': ping\r\nid: ignored\nretry: 500\r\n\n' +
    'event: token\rdata: 第一行\r\ndata:  第二行\n\n' +
    'data:\n\nevent: end\rdata: result\r\r';
  for (const size of [1, 2, 7, 1000]) {
    const events = [];
    const stream = response(text, size);
    const { requestStream } = await loadRequestStream({
      post: async () => stream
    });
    const result = await requestStream('/v1/task/stream', {
      onEvent: event => {
        events.push(event);
        if (event.event === 'end') return event.data;
      }
    });
    assert.equal(result, 'result');
    assert.deepEqual(events, [
      { event: 'token', data: '第一行\n 第二行' },
      { event: 'message', data: '' },
      { event: 'end', data: 'result' }
    ]);
    assert.equal(stream.body.locked, false);
  }
});

test(
  '以 CR 结束的完整事件立即交付，无需等待下一片或 EOF',
  { timeout: 1000 },
  async () => {
    let cancelled = false;
    const stream = new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(
            new TextEncoder().encode('event: end\rdata: result\r\r')
          );
        },
        cancel() {
          cancelled = true;
        }
      }),
      { headers: { 'content-type': 'text/event-stream' } }
    );
    const { requestStream } = await loadRequestStream({
      post: async () => stream
    });
    const result = await requestStream('/v1/task/stream', {
      onEvent: event => (event.event === 'end' ? event.data : undefined)
    });
    assert.equal(result, 'result');
    assert.equal(cancelled, true);
    assert.equal(stream.body.locked, false);
  }
);

test('默认 POST 传递请求体，异步事件回调按顺序执行并允许 false 作为结果', async () => {
  const values = [];
  const { requestStream } = await loadRequestStream({
    post: async (url, body) => {
      assert.equal(url, '/v1/task/stream');
      assert.deepEqual(body, { prompt: 'test' });
      return response(
        'data: one\n\ndata: two\n\nevent: end\ndata: false\n\n',
        1000
      );
    }
  });
  const result = await requestStream('/v1/task/stream', {
    body: { prompt: 'test' },
    onEvent: async event => {
      await Promise.resolve();
      values.push(event.data);
      if (event.event === 'end') return false;
    }
  });
  assert.equal(result, false);
  assert.deepEqual(values, ['one', 'two', 'false']);
});

test(
  '取消等待中的 read 及时结束、释放连接且不交付事件',
  { timeout: 1000 },
  async () => {
    const controller = new AbortController();
    let started;
    const waiting = new Promise(resolve => {
      started = resolve;
    });
    let cancelled = false;
    let events = 0;
    const stream = new Response(
      new ReadableStream({
        pull() {
          started();
        },
        cancel() {
          cancelled = true;
        }
      }),
      { headers: { 'content-type': 'text/event-stream' } }
    );
    const { requestStream } = await loadRequestStream({
      post: async () => stream
    });
    const rejected = assert.rejects(
      requestStream('/v1/task/stream', {
        signal: controller.signal,
        onEvent: () => {
          events++;
        }
      }),
      { name: 'AbortError' }
    );
    await waiting;
    controller.abort();
    await rejected;
    assert.equal(cancelled, true);
    assert.equal(stream.body.locked, false);
    assert.equal(events, 0);
  }
);

test('已取消的操作不发起 HTTP 请求', async () => {
  const controller = new AbortController();
  controller.abort();
  let requests = 0;
  const { requestStream } = await loadRequestStream({
    post: async () => {
      requests++;
    }
  });
  await assert.rejects(
    requestStream('/v1/task/stream', {
      signal: controller.signal,
      onEvent: () => {}
    }),
    { name: 'AbortError' }
  );
  assert.equal(requests, 0);
});

test('回调失败后不重发请求、不交付后续事件并释放 reader', async () => {
  let requests = 0;
  let events = 0;
  let cancelled = false;
  const stream = response(
    'data: partial\n\nevent: end\ndata: late\n\n' + 'x'.repeat(1000),
    1000,
    () => {
      cancelled = true;
    }
  );
  const { requestStream } = await loadRequestStream({
    post: async () => {
      requests++;
      return stream;
    }
  });
  await assert.rejects(
    requestStream('/v1/task/stream', {
      onEvent: () => {
        events++;
        throw new Error('处理失败');
      }
    }),
    /处理失败/
  );
  assert.equal(requests, 1);
  assert.equal(events, 1);
  assert.equal(cancelled, true);
  assert.equal(stream.body.locked, false);
});

test('无效响应类型关闭响应体；未收到业务完成事件的 EOF 报错', async () => {
  let cancelled = false;
  const invalid = new Response(
    new ReadableStream({
      cancel() {
        cancelled = true;
      }
    }),
    {
      headers: { 'content-type': 'text/event-stream-invalid' }
    }
  );
  const { requestStream } = await loadRequestStream({
    post: async () => invalid
  });
  await assert.rejects(
    requestStream('/v1/task/stream', { onEvent: () => {} }),
    /无效的流式响应/
  );
  assert.equal(cancelled, true);
  for (const text of [
    '',
    'data: partial\n\n',
    'event: end\ndata: unfinished'
  ]) {
    const stream = response(text);
    const { requestStream } = await loadRequestStream({
      post: async () => stream
    });
    await assert.rejects(
      requestStream('/v1/task/stream', {
        onEvent: event => (event.event === 'end' ? event.data : undefined)
      }),
      /流式响应中断/
    );
    assert.equal(stream.body.locked, false);
  }
});

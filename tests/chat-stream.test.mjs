import assert from 'node:assert/strict';
import test from 'node:test';
import { loadStreamChat } from './helpers/request-stream.mjs';

async function readChatStream(
  response,
  onDelta,
  signal = new AbortController().signal
) {
  const { streamChat } = await loadStreamChat({
    post: async () => response
  });
  return streamChat([], onDelta, signal);
}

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

test('UTF-8、CRLF 和事件任意分片均能实时追加', async () => {
  const text =
    ': ping\r\n\r\nevent: delta\r\ndata: {"content":"你好🙂"}\r\n\r\n' +
    'event: delta\ndata: {"content":" 世界"}\n\nevent: done\ndata: {"finish_reason":"stop","usage":{"total_tokens":12}}\n\n';
  for (const size of [1, 2, 7, 1000]) {
    const deltas = [];
    const result = await readChatStream(response(text, size), value =>
      deltas.push(value)
    );
    assert.deepEqual(deltas, ['你好🙂', ' 世界']);
    assert.equal(result.finish_reason, 'stop');
    assert.equal(result.usage.total_tokens, 12);
  }
});

test('多行 data、多个事件和心跳在同一个分片中正常解析', async () => {
  const deltas = [];
  const text =
    ': ping\n\nevent: delta\ndata: {\ndata: "content":"ok"}\n\nevent: done\ndata: {"finish_reason":"length"}\n\n';
  const result = await readChatStream(response(text, 1000), value =>
    deltas.push(value)
  );
  assert.deepEqual(deltas, ['ok']);
  assert.equal(result.finish_reason, 'length');
});

test('上游中断事件保留错误原因和已经输出的文本', async () => {
  const deltas = [];
  await assert.rejects(
    readChatStream(
      response(
        'event: delta\ndata: {"content":"partial"}\n\nevent: error\ndata: {"message":"生成超时"}\n\n'
      ),
      value => deltas.push(value)
    ),
    /生成超时/
  );
  assert.deepEqual(deltas, ['partial']);
});

test('未收到完整 done 事件的 EOF 报错', async () => {
  for (const text of [
    '',
    'event: delta\ndata: {"content":"partial"}\n\n',
    'event: done\ndata: {}'
  ]) {
    await assert.rejects(
      readChatStream(response(text), () => {}),
      /流式响应中断/
    );
  }
});

test('无效 JSON、字段或响应类型报错', async () => {
  for (const text of [
    'event: delta\ndata: invalid\n\n',
    'event: delta\ndata: {"content":12}\n\n',
    'event: delta\ndata: null\n\n',
    'event: done\ndata: []\n\n'
  ]) {
    await assert.rejects(
      readChatStream(response(text), () => {}),
      /无效的数据/
    );
  }
  await assert.rejects(
    readChatStream(new Response('{}'), () => {}),
    /无效的流式响应/
  );
});

test('完成时取消读取剩余响应', async () => {
  let cancelled = false;
  const result = await readChatStream(
    response(
      'event: done\ndata: {"finish_reason":"stop"}\n\n' + 'x'.repeat(1000),
      1,
      () => {
        cancelled = true;
      }
    ),
    () => {}
  );
  assert.equal(result.finish_reason, 'stop');
  assert.equal(cancelled, true);
});

test('停止生成拒绝迟到片段并释放 reader', async () => {
  const controller = new AbortController();
  const deltas = [];
  const stream = response(
    'event: delta\ndata: {"content":"first"}\n\nevent: delta\ndata: {"content":"late"}\n\n',
    1000
  );
  await assert.rejects(
    readChatStream(
      stream,
      value => {
        deltas.push(value);
        controller.abort();
      },
      controller.signal
    ),
    { name: 'AbortError' }
  );
  assert.deepEqual(deltas, ['first']);
  assert.equal(stream.body.locked, false);
});

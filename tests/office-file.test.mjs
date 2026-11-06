import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import test, { after, before } from 'node:test';
import ts from 'typescript';

const source = await readFile(
  new URL('../src/components/OfficePreview/file.ts', import.meta.url),
  'utf8'
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext
  }
});
const { readOfficeFile, officeSourceFromUrl, MAX_OFFICE_FILE_SIZE } =
  await import(
    `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
  );
const example = await readFile(
  new URL('../public/preview-examples/example.docx', import.meta.url)
);
let origin;
const server = createServer((request, response) => {
  if (request.url === '/missing') {
    response.writeHead(404).end('Not found');
  } else if (request.url === '/login') {
    response
      .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      .end('<html>Login</html>');
  } else if (request.url === '/oversize') {
    response
      .writeHead(200, { 'content-length': MAX_OFFICE_FILE_SIZE + 1 })
      .end();
  } else if (request.url === '/empty') {
    response.writeHead(200).end();
  } else if (request.url === '/slow') {
    response.writeHead(200, { 'content-type': 'application/octet-stream' });
    response.flushHeaders();
    response.write('PK');
    // 连接保持打开，由测试 AbortSignal 取消。
  } else {
    response
      .writeHead(200, { 'content-type': 'application/octet-stream' })
      .end(example);
  }
});

before(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
});

const remote = pathname => ({
  name: 'document.docx',
  url: `${origin}${pathname}`
});
const signal = () => new AbortController().signal;

test('本地 Office 文件与带签名参数的链接读取相同原始内容', async () => {
  const file = new File([example], 'example.docx');
  const localData = await readOfficeFile({ name: file.name, file }, signal());
  const remoteData = await readOfficeFile(
    remote('/document?token=signed'),
    signal()
  );
  assert.deepEqual(Buffer.from(localData), example);
  assert.deepEqual(Buffer.from(remoteData), example);
});

test('空文件和空响应提示文件为空', async () => {
  const file = new File([], 'empty.docx');
  await assert.rejects(
    readOfficeFile({ name: file.name, file }, signal()),
    /emptyFile/
  );
  await assert.rejects(readOfficeFile(remote('/empty'), signal()), /emptyFile/);
});

test('HTTP 404 和返回登录 HTML 的文档地址提示加载错误', async () => {
  await assert.rejects(
    readOfficeFile(remote('/missing'), signal()),
    /networkError/
  );
  await assert.rejects(
    readOfficeFile(remote('/login'), signal()),
    /networkError/
  );
});

test('声明超过限制的响应在读取正文之前被拒绝', async () => {
  await assert.rejects(
    readOfficeFile(remote('/oversize'), signal()),
    /tooLarge/
  );
});

test('超大本地文件在读取正文之前被拒绝', async () => {
  let reads = 0;
  const file = {
    size: MAX_OFFICE_FILE_SIZE + 1,
    arrayBuffer() {
      reads++;
      throw new Error('Should not read');
    }
  };
  await assert.rejects(
    readOfficeFile({ name: 'large.docx', file }, signal()),
    /tooLarge/
  );
  assert.equal(reads, 0);
});

test('取消链接读取会中断正在传输的响应', async () => {
  const controller = new AbortController();
  const reading = readOfficeFile(remote('/slow'), controller.signal);
  const abort = setTimeout(() => controller.abort(), 30);
  try {
    await assert.rejects(reading, error => error.name === 'AbortError');
  } finally {
    clearTimeout(abort);
  }
});

test('文档链接保留查询参数、支持相对地址，并拒绝非 HTTP 协议', () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { location: { href: `${origin}/preview/word` } }
  });
  try {
    const result = officeSourceFromUrl(
      '/docs/%E7%A4%BA%E4%BE%8B.docx?token=a%2Fb'
    );
    assert.equal(result.name, '示例.docx');
    assert.equal(
      result.url,
      `${origin}/docs/%E7%A4%BA%E4%BE%8B.docx?token=a%2Fb`
    );
    assert.throws(
      () => officeSourceFromUrl('javascript:alert(1)'),
      /invalidUrl/
    );
    assert.throws(
      () => officeSourceFromUrl('file:///document.docx'),
      /invalidUrl/
    );
  } finally {
    if (originalWindow)
      Object.defineProperty(globalThis, 'window', originalWindow);
    else delete globalThis.window;
  }
});

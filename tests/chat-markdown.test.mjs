import assert from 'node:assert/strict';
import test, { after, afterEach, beforeEach } from 'node:test';
import react from '@vitejs/plugin-react';
import { createInstance } from 'i18next';
import { JSDOM, VirtualConsole } from 'jsdom';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createServer } from 'vite';

// DOMPurify 必须在导入渲染器之前获得 DOM；测试挂载实际的 React 组件。
const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
  virtualConsole: new VirtualConsole()
});
const globals = [
  'window',
  'document',
  'navigator',
  'HTMLElement',
  'Element',
  'Node',
  'SVGElement',
  'ShadowRoot',
  'MutationObserver',
  'getComputedStyle',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'IS_REACT_ACT_ENVIRONMENT'
];
const originalGlobals = new Map(
  globals.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)])
);
for (const key of globals) {
  let value = key === 'window' ? dom.window : dom.window[key];
  if (key === 'IS_REACT_ACT_ENVIRONMENT') value = true;
  if (
    [
      'getComputedStyle',
      'requestAnimationFrame',
      'cancelAnimationFrame'
    ].includes(key)
  ) {
    value = value.bind(dom.window);
  }
  Object.defineProperty(globalThis, key, {
    value,
    configurable: true,
    writable: true
  });
}
window.matchMedia = query => ({
  matches: false,
  media: query,
  onchange: null,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent() {
    return true;
  }
});

// 使用项目已有的 Vite 转换 TSX 和 CSS，避免为测试再引入打包器。
const server = await createServer({
  configFile: false,
  plugins: [react()],
  resolve: { alias: { '@': new URL('../src', import.meta.url).pathname } },
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
  ssr: { noExternal: ['@ant-design/x-markdown'] }
});
const { default: ChatMarkdown } = await server.ssrLoadModule(
  '/src/components/ChatMarkdown/index.tsx'
);
const { default: translations } = await server.ssrLoadModule(
  '/src/locales/zh-CN.ts'
);
const { ConfigProvider, theme } = await import('antd');
const i18n = createInstance();
await i18n.init({
  lng: 'zh-CN',
  resources: { 'zh-CN': { translation: translations } },
  interpolation: { escapeValue: false }
});

let container;
let root;
beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  delete document.execCommand;
  delete navigator.clipboard;
});
after(async () => {
  await server.close();
  dom.window.close();
  for (const [key, descriptor] of originalGlobals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else delete globalThis[key];
  }
});

async function render(
  content,
  streaming = false,
  algorithm = theme.defaultAlgorithm
) {
  await act(async () =>
    root.render(
      createElement(
        I18nextProvider,
        { i18n },
        createElement(
          ConfigProvider,
          { theme: { algorithm } },
          createElement(ChatMarkdown, { content, streaming })
        )
      )
    )
  );
}

test('GFM 表格、任务列表、换行和行内代码保持正常显示', async () => {
  await render(
    '# 标题\n\n第一行\n第二行\n\n~~删除~~ 和 `inline`\n\n' +
      '- [x] 完成\n\n| 名称 | 值 |\n| --- | --- |\n| 中文 | 42 |\n'
  );
  assert.equal(container.querySelector('h1').textContent, '标题');
  assert.ok(container.querySelector('p br'));
  assert.equal(container.querySelector('del').textContent, '删除');
  assert.equal(container.querySelector('code').textContent, 'inline');
  assert.equal(container.querySelector('input[type="checkbox"]').checked, true);
  assert.equal(container.querySelector('td').textContent, '中文');
  assert.equal(container.querySelectorAll('.chat-code-block').length, 0);
});

test('代码块高亮、未知语言降级，并把代码中的 HTML 作为文本保留', async () => {
  await render(
    '```python\nprint("<script>alert(1)</script>")\n```\n\n' +
      '```unknown-language\n<img src=x onerror=alert(1)>\n```\n\n' +
      '```\nplain & text\n```'
  );
  const blocks = container.querySelectorAll('.chat-code-block');
  assert.equal(blocks.length, 3);
  assert.ok(blocks[0].querySelector('.hljs-string'));
  assert.equal(
    blocks[0].querySelector('code').textContent,
    'print("<script>alert(1)</script>")\n'
  );
  assert.equal(
    blocks[1].querySelector('code').textContent,
    '<img src=x onerror=alert(1)>\n'
  );
  assert.equal(blocks[2].querySelector('code').textContent, 'plain & text\n');
  assert.equal(blocks[1].querySelector('.hljs'), null);
  assert.equal(container.querySelector('script, img, pre pre'), null);
  assert.equal(
    container.querySelectorAll('button[aria-label="复制代码"]').length,
    3
  );
});

test('复制按钮复制原始代码而不是高亮 HTML，并显示成功状态', async () => {
  await render('```js\nconst value = "中文 & <tag>";\n```');
  let copied;
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      async writeText(text) {
        copied = text;
      }
    }
  });
  await act(async () => {
    container.querySelector('button[aria-label="复制代码"]').click();
  });
  assert.equal(copied, 'const value = "中文 & <tag>";\n');
  assert.ok(container.querySelector('button[aria-label="已复制"]'));
});

test('流式补全未闭合强调，完成、停止或失败时刷新为最终文本', async () => {
  const partial = '前文\n\n**正在生成';
  await render(partial, true);
  assert.equal(container.querySelector('strong').textContent, '正在生成');
  await render(partial, false);
  assert.equal(container.querySelector('strong'), null);
  assert.ok(container.textContent.includes('**正在生成'));
  await render(partial + '**', true);
  await render(partial + '**', false);
  assert.equal(container.querySelector('strong').textContent, '正在生成');
});

test('未完成链接在流式期间不可点击，结束后保留全部输出', async () => {
  const partial = '参考 [文档](https://';
  await render(partial, true);
  assert.equal(container.querySelector('a'), null);
  await render(partial, false);
  assert.ok(container.textContent.includes(partial));
  await render(partial + 'example.com)', false);
  const link = container.querySelector('a');
  assert.equal(link.href, 'https://example.com/');
  assert.equal(link.target, '_blank');
  assert.ok(link.rel.includes('noopener'));
});

test('连续追加代码和新标题时复用已完成段落，结束后保留最新代码', async () => {
  const initial = '# 第一段\n\n**已完成**\n\n# 第二段\n\n```python\nprint("你';
  await render(initial, true);
  const firstHeading = container.querySelector('h1');
  assert.ok(
    container.querySelector('pre code').textContent.includes('print("你')
  );
  const completed = initial + '好")\n```\n\n# 第三段\n\n结束。';
  await render(completed, true);
  assert.equal(container.querySelector('h1'), firstHeading);
  assert.equal(
    container.querySelector('pre code').textContent,
    'print("你好")\n'
  );
  await render(completed, false);
  assert.equal(container.querySelector('h1'), firstHeading);
  assert.equal(
    container.querySelector('pre code').textContent,
    'print("你好")\n'
  );
  assert.ok(container.textContent.trimEnd().endsWith('结束。'));
});

test('原始 HTML 与危险链接不可执行，合法 Markdown 与公式保留', async () => {
  const content =
    '<img src=x onerror=alert(1)>\n<script>alert(1)</script>\n\n' +
    '[bad](javascript:alert(1))\n\n[bad-data](data:text/html;base64,PHNjcmlwdD4=)\n\n' +
    '**safe**\n\n$x^2$\n\n$$\n\\frac{1}{2}\n$$\n\n\\(y^2\\)';
  for (const streaming of [true, false]) {
    await render(content, streaming);
    assert.equal(container.querySelector('img, script'), null);
    assert.ok(container.textContent.includes('<img src=x onerror=alert(1)>'));
    assert.ok(container.textContent.includes('<script>alert(1)</script>'));
    for (const link of container.querySelectorAll('a')) {
      assert.ok(!/^(javascript|data):/i.test(link.getAttribute('href') || ''));
    }
    assert.equal(container.querySelector('strong').textContent, 'safe');
    assert.equal(container.querySelectorAll('.katex').length, 3);
  }
});

test('切换深浅色主题时更新样式，并保留代码内容和高亮', async () => {
  const content = '```js\nconst theme = "dark";\n```';
  await render(content);
  const lightClass = container.querySelector('.x-markdown').className;
  await render(content, false, theme.darkAlgorithm);
  assert.notEqual(container.querySelector('.x-markdown').className, lightClass);
  assert.equal(
    container.querySelector('pre code').textContent,
    'const theme = "dark";\n'
  );
  assert.ok(container.querySelector('.hljs-keyword'));
});

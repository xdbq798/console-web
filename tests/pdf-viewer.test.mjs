import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, afterEach, beforeEach } from 'node:test';
import react from '@vitejs/plugin-react';
import { createInstance } from 'i18next';
import { JSDOM, VirtualConsole } from 'jsdom';
import { act, createElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { createServer } from 'vite';

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
  virtualConsole: new VirtualConsole()
});
const globalNames = [
  'window',
  'document',
  'navigator',
  'HTMLElement',
  'HTMLInputElement',
  'Element',
  'Node',
  'SVGElement',
  'ShadowRoot',
  'MutationObserver',
  'getComputedStyle',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'ResizeObserver',
  'IS_REACT_ACT_ENVIRONMENT',
  '__pdfMocks'
];
const originalGlobals = new Map(
  globalNames.map(key => [
    key,
    Object.getOwnPropertyDescriptor(globalThis, key)
  ])
);
const observers = new Set();
let containerWidth = 960;
class TestResizeObserver {
  constructor(callback) {
    this.callback = callback;
  }
  observe(target) {
    this.target = target;
    observers.add(this);
    this.resize();
  }
  resize() {
    this.callback([
      { target: this.target, contentRect: { width: containerWidth } }
    ]);
  }
  disconnect() {
    observers.delete(this);
  }
}
for (const key of globalNames) {
  let value = key === 'window' ? dom.window : dom.window[key];
  if (key === 'ResizeObserver') value = TestResizeObserver;
  if (key === 'IS_REACT_ACT_ENVIRONMENT') value = true;
  if (key === '__pdfMocks') value = { documents: [], pages: [] };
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
const { createRoot } = await import('react-dom/client');

// 使用真实的预览组件、React 和 Ant Design，只控制 PDF.js 的异步完成时机。
const cacheDir = await mkdtemp(join(tmpdir(), 'pdf-preview-tests-'));
const server = await createServer({
  cacheDir,
  configFile: false,
  plugins: [
    {
      name: 'pdf-test-renderer',
      enforce: 'pre',
      resolveId(source) {
        if (source === 'react-pdf') return '\0pdf-test-renderer';
      },
      load(id) {
        if (id !== '\0pdf-test-renderer') return;
        return `
          import { createElement, useEffect, useRef, useState } from 'react';
          export const pdfjs = { GlobalWorkerOptions: {} };
          export function Document(props) {
            const [status, setStatus] = useState('loading');
            const record = useRef({ disposed: false });
            record.current.props = props;
            record.current.succeed = total => {
              setStatus('ready');
              props.onLoadSuccess({ numPages: total });
            };
            record.current.fail = (kind = 'onLoadError') => {
              setStatus('error');
              props[kind](new Error('PDF load failed'));
            };
            useEffect(() => {
              globalThis.__pdfMocks.documents.push(record.current);
              return () => { record.current.disposed = true; };
            }, []);
            const content = !props.file ? props.noData : status === 'loading'
              ? props.loading : status === 'error' ? props.error : props.children;
            return createElement('div', { className: props.className }, content);
          }
          export function Page(props) {
            const record = useRef({ disposed: false });
            record.current.props = props;
            useEffect(() => {
              globalThis.__pdfMocks.pages.push(record.current);
              return () => { record.current.disposed = true; };
            }, []);
            return createElement('div', {
              className: props.className,
              'data-page': props.pageNumber, 'data-width': props.width
            });
          }
        `;
      }
    },
    react()
  ],
  server: { middlewareMode: true, hmr: false },
  ssr: { noExternal: ['react-pdf'] },
  optimizeDeps: { noDiscovery: true }
});
const { default: PdfViewer } = await server.ssrLoadModule(
  '/src/components/PdfViewer.tsx'
);
const { default: zh } = await server.ssrLoadModule('/src/locales/zh-CN.ts');
const { default: en } = await server.ssrLoadModule('/src/locales/en-US.ts');
const i18n = createInstance();
await i18n.init({
  lng: 'zh-CN',
  resources: { 'zh-CN': { translation: zh }, 'en-US': { translation: en } },
  interpolation: { escapeValue: false }
});

let container;
let root;
beforeEach(async () => {
  __pdfMocks.documents = [];
  __pdfMocks.pages = [];
  containerWidth = 960;
  await i18n.changeLanguage('zh-CN');
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  assert.equal(observers.size, 0);
});
after(async () => {
  await server.close();
  await rm(cacheDir, { recursive: true, force: true });
  dom.window.close();
  for (const [key, descriptor] of originalGlobals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else delete globalThis[key];
  }
});

const currentDocument = () =>
  __pdfMocks.documents.findLast(record => !record.disposed);
const currentPage = () => __pdfMocks.pages.findLast(record => !record.disposed);
const button = label =>
  [...container.querySelectorAll('button')].find(
    element =>
      element.getAttribute('aria-label') === label ||
      element.textContent.replace(/\s/g, '') === label.replace(/\s/g, '')
  );
const busy = () =>
  container.querySelector('.pdf-preview-viewport').getAttribute('aria-busy');
async function render(file = '/example.pdf') {
  await act(async () =>
    root.render(
      createElement(
        I18nextProvider,
        { i18n },
        createElement(PdfViewer, { file })
      )
    )
  );
}
async function completePage() {
  await act(async () => currentPage().props.onRenderSuccess());
}
async function load(total = 5) {
  await act(async () => currentDocument().succeed(total));
  await completePage();
}
async function click(label) {
  assert.ok(button(label), `Missing button: ${label}`);
  await act(async () => button(label).click());
}
async function inputPage(value) {
  const input = container.querySelector('input[aria-label="页码"]');
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    ).set.call(input, value);
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
}

test('加载和渲染期间禁用操作，适应宽度及缩放不重新加载文档', async () => {
  await render();
  assert.ok(container.textContent.includes('正在加载 PDF'));
  assert.equal(busy(), 'true');
  assert.ok(
    [...container.querySelectorAll('button')].every(element => element.disabled)
  );
  await act(async () => currentDocument().succeed(5));
  assert.equal(currentPage().props.width, 960);
  assert.equal(button('下一页').disabled, true);
  await completePage();
  assert.equal(button('下一页').disabled, false);
  assert.equal(button('上一页').disabled, true);
  await act(async () => {
    containerWidth = 480;
    for (const observer of observers) observer.resize();
  });
  assert.equal(currentPage().props.width, 480);
  assert.equal(busy(), 'true');
  await completePage();
  await click('放大');
  assert.equal(currentPage().props.width, 600);
  await completePage();
  await click('适应宽度');
  assert.equal(currentPage().props.width, 480);
  await completePage();
  for (let i = 0; i < 2; i++) {
    await click('缩小');
    await completePage();
  }
  assert.equal(currentPage().props.width, 240);
  assert.equal(button('缩小').disabled, true);
  for (let i = 0; i < 6; i++) {
    await click('放大');
    await completePage();
  }
  assert.equal(currentPage().props.width, 960);
  assert.equal(button('放大').disabled, true);
  assert.equal(__pdfMocks.documents.length, 1);
});

test('支持多位页码跳转，限制页码范围，并防止空输入产生第零页', async () => {
  await render();
  await load(12);
  await inputPage('12');
  assert.equal(currentPage().props.pageNumber, 1);
  await click('跳转');
  assert.equal(currentPage().props.pageNumber, 12);
  await completePage();
  assert.equal(button('下一页').disabled, true);
  await click('上一页');
  assert.equal(currentPage().props.pageNumber, 11);
  await completePage();
  await inputPage('999');
  await act(async () =>
    container.querySelector('input').dispatchEvent(
      new window.KeyboardEvent('keydown', {
        key: 'Enter',
        keyCode: 13,
        bubbles: true
      })
    )
  );
  assert.equal(currentPage().props.pageNumber, 12);
  await completePage();
  await inputPage('');
  await click('跳转');
  assert.equal(currentPage().props.pageNumber, 12);
  await inputPage('-1');
  await click('跳转');
  assert.equal(currentPage().props.pageNumber, 1);
  await completePage();
  assert.equal(button('上一页').disabled, true);
});

test('切换到较短文档重置页码，并忽略旧文档的迟到回调', async () => {
  await render('/long.pdf');
  await load(5);
  await inputPage('4');
  await click('跳转');
  await completePage();
  const oldDocument = currentDocument();
  const oldPage = currentPage();
  await render('/short.pdf');
  assert.equal(oldDocument.disposed, true);
  assert.equal(container.querySelector('input').value, '1');
  assert.ok(container.textContent.includes('/ 共 -- 页'));
  await act(async () => oldDocument.props.onLoadSuccess({ numPages: 99 }));
  assert.ok(container.textContent.includes('/ 共 -- 页'));
  await load(2);
  await act(async () => oldPage.props.onRenderError(new Error('Late error')));
  assert.equal(currentPage().props.pageNumber, 1);
  assert.equal(busy(), 'false');
  assert.equal(button('下一页').disabled, false);
});

test('文档和来源加载失败显示重试，重试及空文件清除旧状态', async () => {
  await render();
  await act(async () => currentDocument().fail());
  assert.ok(container.textContent.includes('无法加载 PDF'));
  assert.equal(busy(), 'false');
  assert.equal(button('下一页').disabled, true);
  await click('重试');
  assert.equal(__pdfMocks.documents.length, 2);
  assert.equal(currentDocument().props.file, '/example.pdf');
  assert.equal(busy(), 'true');
  await act(async () => currentDocument().fail('onSourceError'));
  await click('重试');
  await load(2);
  await render(null);
  assert.ok(container.textContent.includes('尚未选择文件'));
  assert.equal(busy(), 'false');
  assert.equal(button('下一页').disabled, true);
});

test('页面失败只重试当前页，过期页面回调不影响新页的就绪状态', async () => {
  await render();
  await load(5);
  await click('下一页');
  await completePage();
  for (const failure of ['onRenderError', 'onLoadError']) {
    const oldPage = currentPage();
    await act(async () => oldPage.props[failure](new Error('Page failed')));
    assert.ok(container.textContent.includes('这一页暂时无法显示'));
    assert.equal(button('下一页').disabled, true);
    await click('重试');
    assert.equal(currentPage().props.pageNumber, 2);
    assert.equal(busy(), 'true');
    await completePage();
    await act(async () => {
      oldPage.props.onRenderSuccess();
      oldPage.props.onRenderError(new Error('Late render error'));
    });
    assert.equal(busy(), 'false');
    assert.equal(button('下一页').disabled, false);
  }
  assert.equal(__pdfMocks.documents.length, 1);
});

test('本地文件按对象身份切换，语言切换保留阅读进度', async () => {
  const file = new File(['PDF'], 'example.pdf', { type: 'application/pdf' });
  await render(file);
  await load(3);
  await click('下一页');
  await completePage();
  await render(file);
  assert.equal(__pdfMocks.documents.length, 1);
  await act(async () => i18n.changeLanguage('en-US'));
  assert.equal(currentPage().props.pageNumber, 2);
  assert.equal(button('Next page').disabled, false);
  await render(new File(['PDF'], 'example.pdf', { type: 'application/pdf' }));
  assert.equal(__pdfMocks.documents.length, 2);
  assert.equal(container.querySelector('input').value, '1');
});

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
const originalGlobals = new Map();
for (const key of [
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
  'IS_REACT_ACT_ENVIRONMENT',
  '__editorMocks'
]) {
  originalGlobals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  let value = key === 'window' ? dom.window : dom.window[key];
  if (key === 'IS_REACT_ACT_ENVIRONMENT') value = true;
  if (key === '__editorMocks')
    value = { configured: false, attempts: [], editors: [], crash: false };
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
window.matchMedia = () => ({
  matches: false,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {}
});
let fullscreenElement = null;
Object.defineProperty(document, 'fullscreenElement', {
  get: () => fullscreenElement
});
const changeFullscreen = element => {
  fullscreenElement = element;
  document.dispatchEvent(new window.Event('fullscreenchange'));
};
HTMLElement.prototype.requestFullscreen = async function () {
  changeFullscreen(this);
};
document.exitFullscreen = async () => changeFullscreen(null);
const { createRoot } = await import('react-dom/client');
const cacheDir = await mkdtemp(join(tmpdir(), 'console-editor-tests-'));
const server = await createServer({
  cacheDir,
  configFile: false,
  plugins: [
    {
      name: 'editor-test-runtime',
      enforce: 'pre',
      resolveId(source, importer) {
        if (source === '@monaco-editor/react') return '\0editor-test-react';
        if (
          (source === './monaco' && importer?.endsWith('/MonacoEditor.tsx')) ||
          /\/components\/monaco(?:\.ts)?$/.test(source)
        )
          return '\0editor-test-runtime';
      },
      load(id) {
        if (id === '\0editor-test-runtime')
          return 'globalThis.__editorMocks.configured = true;';
        if (id !== '\0editor-test-react') return;
        return `
          import { createElement, useEffect, useRef } from 'react';
          export const loader = {
            init() {
              if (!globalThis.__editorMocks.configured) throw new Error('Runtime not configured');
              return new Promise((resolve, reject) => globalThis.__editorMocks.attempts.push({ resolve, reject }));
            }
          };
          export default function Editor(props) {
            const record = useRef({ props, disposed: false });
            record.current.props = props;
            useEffect(() => {
              globalThis.__editorMocks.editors.push(record.current);
              return () => { record.current.disposed = true; };
            }, []);
            if (globalThis.__editorMocks.crash) throw new Error('Editor creation failed');
            return createElement('textarea', { 'data-editor': true, defaultValue: props.value });
          }
        `;
      }
    },
    react()
  ],
  resolve: { alias: { '@': new URL('../src', import.meta.url).pathname } },
  server: { middlewareMode: true, hmr: false },
  ssr: { noExternal: ['@monaco-editor/react'] },
  optimizeDeps: { noDiscovery: true }
});
const { default: EditorPage } = await server.ssrLoadModule(
  '/src/views/preview/Editor.tsx'
);
await server.ssrLoadModule('/src/components/monaco.ts');
const { default: zh } = await server.ssrLoadModule('/src/locales/zh-CN.ts');
const { default: en } = await server.ssrLoadModule('/src/locales/en-US.ts');
const i18n = createInstance();
await i18n.init({
  lng: 'zh-CN',
  keySeparator: false,
  resources: { 'zh-CN': { translation: zh }, 'en-US': { translation: en } }
});

let root;
let container;
beforeEach(async () => {
  __editorMocks.attempts = [];
  __editorMocks.editors = [];
  __editorMocks.crash = false;
  fullscreenElement = null;
  await i18n.changeLanguage('zh-CN');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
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
const button = label =>
  [...container.querySelectorAll('button')].find(
    element =>
      element.textContent.replace(/\s/g, '') === label.replace(/\s/g, '')
  );
async function render() {
  await act(async () =>
    root.render(
      createElement(I18nextProvider, { i18n }, createElement(EditorPage))
    )
  );
  await act(async () => new Promise(setImmediate));
}
async function click(label) {
  assert.ok(button(label), `Missing button: ${label}`);
  await act(async () => button(label).click());
  await act(async () => new Promise(setImmediate));
}
async function succeed() {
  assert.ok(__editorMocks.attempts.at(-1), 'Local initialization should start');
  await act(async () => __editorMocks.attempts.at(-1).resolve({}));
}

test('本地初始化完成前不挂载编辑器，失败后重试恢复，并启用容器尺寸适配', async () => {
  await render();
  assert.ok(container.textContent.includes('正在加载编辑器'));
  assert.equal(__editorMocks.editors.length, 0);
  await act(async () =>
    __editorMocks.attempts[0].reject(new Error('Load failed'))
  );
  assert.ok(container.textContent.includes('编辑器加载失败'));
  await click('重试');
  assert.equal(__editorMocks.attempts.length, 2);
  await succeed();
  assert.equal(__editorMocks.editors.length, 1);
  assert.equal(__editorMocks.editors[0].props.height, '100%');
  assert.equal(__editorMocks.editors[0].props.options.automaticLayout, true);
});

test('编辑器创建异常显示重试，重试会重新创建实例', async () => {
  await render();
  __editorMocks.crash = true;
  const originalError = console.error;
  console.error = () => {};
  try {
    await succeed();
  } finally {
    console.error = originalError;
  }
  assert.ok(container.textContent.includes('编辑器加载失败'));
  __editorMocks.crash = false;
  await click('重试');
  await succeed();
  assert.ok(container.querySelector('[data-editor]'));
});

test('加载超时允许重试，上一轮迟到的结果不会挂载编辑器', async () => {
  const originalTimeout = window.setTimeout;
  const timeouts = [];
  window.setTimeout = (callback, delay, ...args) => {
    if (delay === 20_000) timeouts.push(callback);
    return originalTimeout.call(window, callback, delay, ...args);
  };
  try {
    await render();
    await act(async () => timeouts[0]());
    assert.ok(container.textContent.includes('编辑器加载失败'));
    await click('重试');
    await act(async () => __editorMocks.attempts[0].resolve({}));
    assert.equal(__editorMocks.editors.length, 0);
    assert.ok(container.textContent.includes('正在加载编辑器'));
    await succeed();
    assert.equal(__editorMocks.editors.length, 1);
  } finally {
    window.setTimeout = originalTimeout;
  }
});

test('全屏按钮及浏览器退出事件保持编辑内容，语言切换更新文案而不重建编辑器', async () => {
  await render();
  await succeed();
  const editor = container.querySelector('[data-editor]');
  editor.value = 'unsaved content';
  const page = container.querySelector('.editor-page');
  await click('全屏');
  assert.equal(document.fullscreenElement, page);
  assert.ok(button('退出全屏'));
  await click('退出全屏');
  assert.equal(document.fullscreenElement, null);
  await click('全屏');
  await act(async () => changeFullscreen(null));
  assert.ok(button('全屏'));
  await act(async () => i18n.changeLanguage('en-US'));
  assert.ok(container.textContent.includes('Code Editor'));
  assert.ok(button('Full screen'));
  assert.ok(container.querySelector('[aria-label="Programming language"]'));
  assert.equal(container.querySelector('[data-editor]'), editor);
  assert.equal(editor.value, 'unsaved content');
  assert.equal(__editorMocks.editors.length, 1);
  page.requestFullscreen = async () => {
    throw new Error('Not allowed');
  };
  await click('Full screen');
  assert.ok(
    container.textContent.includes('Unable to change full screen mode')
  );
  assert.equal(document.fullscreenElement, null);
});

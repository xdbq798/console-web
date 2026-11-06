import { readFile } from 'node:fs/promises';
import ts from 'typescript';

let moduleId = 0;
const compiled = new Map();

async function loadTs(path, bindings = {}) {
  if (!compiled.has(path)) {
    const source = (
      await readFile(new URL(path, import.meta.url), 'utf8')
    ).replace(/^import\s[\s\S]*?;\n/gm, '');
    compiled.set(
      path,
      ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022
        }
      }).outputText
    );
  }
  const id = ++moduleId;
  globalThis.__requestStreamMocks ??= {};
  globalThis.__requestStreamMocks[id] = bindings;
  const prolog = `const { ${Object.keys(bindings).join(', ')} } = globalThis.__requestStreamMocks[${id}];\n`;
  return import(
    `data:text/javascript;base64,${Buffer.from(prolog + compiled.get(path)).toString('base64')}`
  );
}

export const loadRequestStream = http =>
  loadTs('../../src/utils/request-stream.ts', { http });

export async function loadStreamChat(http) {
  const { requestStream } = await loadRequestStream(http);
  const { handleChatStreamEvent } = await loadTs(
    '../../src/utils/chat-stream.ts'
  );
  return loadTs('../../src/api/chat.ts', {
    requestStream,
    handleChatStreamEvent
  });
}

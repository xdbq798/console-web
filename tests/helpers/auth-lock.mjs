import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import { IDBFactory } from 'fake-indexeddb';

const { outputText } = ts.transpileModule(
  await readFile(
    new URL('../../src/utils/auth-lock.ts', import.meta.url),
    'utf8'
  ),
  {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022
    }
  }
);
let moduleId = 0;

export async function loadSessionLock(
  navigator = {},
  indexedDB = new IDBFactory()
) {
  const id = ++moduleId;
  globalThis.__authLockMocks ??= {};
  globalThis.__authLockMocks[id] = { navigator, indexedDB };
  const prolog = `const { navigator, indexedDB } = globalThis.__authLockMocks[${id}];\n`;
  return import(
    `data:text/javascript;base64,${Buffer.from(prolog + outputText).toString('base64')}`
  );
}

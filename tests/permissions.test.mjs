import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(
  new URL('../src/utils/permissions.ts', import.meta.url),
  'utf8'
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext }
});
const { hasCapability, firstAccessibleAdminPage } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);
const user = capabilities => ({
  is_active: true,
  roles: [{ name: 'admin' }],
  permissions: [{ name: 'api:*' }],
  capabilities
});

test('角色名称和原始权限不能替代后端能力', () => {
  assert.equal(hasCapability(user([]), 'api:user:update'), false);
  assert.equal(hasCapability(null, 'api:user:update'), false);
  assert.equal(hasCapability({ is_active: true }, 'api:user:update'), false);
});

test('资料维护与授权入口分别判断', () => {
  const editor = user(['api:user:read', 'api:user:update']);
  assert.equal(hasCapability(editor, 'api:user:update'), true);
  assert.equal(hasCapability(editor, 'api:user:assign-role'), false);
  assert.equal(
    hasCapability({ ...editor, is_active: false }, 'api:user:update'),
    false
  );
});

test('管理入口跳转到可访问的模块', () => {
  assert.equal(
    firstAccessibleAdminPage(user(['api:role:read'])),
    '/admin/role'
  );
  assert.equal(
    firstAccessibleAdminPage(user(['api:permission:read'])),
    '/admin/permission'
  );
  assert.equal(firstAccessibleAdminPage(user([])), undefined);
});

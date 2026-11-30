import type { UserInfo } from '@/types/self';

/** 菜单、路由和按钮都使用后端计算的能力，不在前端解释角色名称。 */
export const hasCapability = (
  user: UserInfo | null | undefined,
  capability: string
): boolean =>
  Boolean(user?.is_active && user.capabilities?.includes(capability));

export const firstAccessibleAdminPage = (
  user: UserInfo | null
): string | undefined =>
  ['user', 'role', 'permission', 'department']
    .find(module => hasCapability(user, `api:${module}:read`))
    ?.replace(/^/, '/admin/');

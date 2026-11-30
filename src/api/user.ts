import type { Res, RoleIdType, UserIdType } from '@/types/common';
import type {
  UserCreateBody,
  UserDetail,
  UserListResponse,
  UserQueryParams,
  UserRolesBody,
  UserUpdateBody
} from '@/types/user';
import type { Role } from '@/types/self';
import type { RoleInfo } from '@/types/role';
import { http } from '@/utils/http';
import { API_VERSION } from './constant';

interface UserDisableBody {
  is_active: boolean;
}

/**
 * 新增用户并分配普通角色。
 * @param body - 用户信息及初始密码。
 * @returns 创建后的用户详情。
 */
export const createUser = (body: UserCreateBody): Res<UserDetail> =>
  http.post<UserDetail>(`${API_VERSION}/user/create`, body);

/**
 * 获取用户详情。
 * @param user_id - 目标用户 ID。
 * @returns 用户基本信息、角色和时间信息。
 */
export const getUserByUserId = (user_id: UserIdType): Res<UserDetail> =>
  http.get<UserDetail>(`${API_VERSION}/user/${user_id}`);

export interface UserRoleOptions {
  user: UserDetail;
  roles: RoleInfo[];
  grantable_role_ids: number[];
}

export const getUserRoleOptions = (userId: UserIdType): Res<UserRoleOptions> =>
  http.get<UserRoleOptions>(`${API_VERSION}/user/${userId}/role-options`);

/**
 * 编辑用户，不提交 password 时保留原密码。
 * @param user_id - 目标用户 ID。
 * @param body - 编辑后的用户信息。
 * @returns 更新后的用户详情。
 */
export const updateUserByUserId = (
  user_id: UserIdType,
  body: UserUpdateBody
): Res<UserDetail> => http.put(`${API_VERSION}/user/${user_id}/update`, body);

/**
 * 删除用户及其角色关联。
 * @param user_id - 目标用户 ID。
 */
export const deleteUserByUserId = (user_id: UserIdType): Res =>
  http.delete(`${API_VERSION}/user/${user_id}/remove`);

/**
 * 禁用某个用户
 */
export const disableUserByUserId = (
  user_id: UserIdType,
  body: UserDisableBody
): Res => http.put(`${API_VERSION}/user/${user_id}/disable`, body);

/**
 * 根据角色ID列表为特定用户分配角色权限。
 */
export const assignRolesByUserId = (
  user_id: UserIdType,
  body: UserRolesBody
): Res => http.post(`${API_VERSION}/user/${user_id}/assign-roles`, body);

/**
 * 获取某个用户的角色列表
 */
export const getRoleListByUserId = (user_id: UserIdType): Res<Role[]> =>
  http.get<Role[]>(`${API_VERSION}/user/${user_id}/roles`);

/**
 * 一次保存用户的完整角色集合，同时新增和移除关联。
 * @param user_id - 目标用户 ID，需要独立的用户角色分配权限。
 * @param body - 保存后应关联的全部角色 ID。
 * @returns 保存后的用户详情，包含最新角色及账号保护标记。
 */
export const updateUserRoles = (
  user_id: UserIdType,
  body: UserRolesBody
): Res<UserDetail> =>
  http.put<UserDetail>(`${API_VERSION}/user/${user_id}/roles`, body);

/**
 * 调整用户归属部门（需要独立的用户部门调整权限）。
 * @param user_id - 目标用户 ID。
 * @param dept_id - 调整后的归属部门 ID。
 * @returns 更新后的用户详情。
 */
export const updateUserDept = (
  user_id: UserIdType,
  dept_id: number
): Res<UserDetail> =>
  http.put<UserDetail>(`${API_VERSION}/user/${user_id}/update-dept`, {
    dept_id
  });

/**
 * 批量删除某个用户的角色
 */
export const batchDeleteRolesByUserId = (
  user_id: UserIdType,
  role_ids: RoleIdType[]
): Res =>
  http.post(`${API_VERSION}/user/${user_id}/remove-roles`, {
    role_ids
  });

/**
 * 获取用户列表（需要登录并具有用户查询权限，支持分页）。
 *
 * @param params - 分页参数，pageSize 会转换为后端要求的 page_size。
 * @returns 用户列表及分页信息。
 */
export const getUserList = ({
  pageSize,
  ...params
}: UserQueryParams): Res<UserListResponse> =>
  http.get<UserListResponse>(`${API_VERSION}/user/list`, {
    ...params,
    page_size: pageSize
  });

/**
 * 获取某个用户的权限列表（需要登录）
 */
export const getPermissionListByUserId = (user_id: UserIdType): Res =>
  http.get(`${API_VERSION}/user/${user_id}/permissions`);

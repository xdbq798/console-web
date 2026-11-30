import type { PageBaseParams, Res, RoleIdType } from '@/types/common';
import type { UserListResponse } from '@/types/user';
import type {
  RoleCreateBody,
  RoleInfo,
  RoleListResponse,
  RoleQueryParams,
  RoleMutationResponse,
  RolePermissionsBody,
  RolePermissionsResponse,
  RoleUpdateBody
} from '@/types/role';
import type { RolePermissionOptions } from '@/types/role';
import type {
  RoleDataScopeInfo,
  RoleDataScopeUpdateBody
} from '@/types/department';
import { http } from '@/utils/http';
import { API_VERSION } from './constant';

/** 分页查看角色关联用户，同时需要用户查询或用户角色分配能力。 */
export const getRoleUsers = (
  roleId: RoleIdType,
  { page, pageSize }: PageBaseParams
): Res<UserListResponse> =>
  http.get(`${API_VERSION}/role/${roleId}/users`, {
    page,
    page_size: pageSize
  });

/**
 * 获取角色列表，需要登录并具有角色查询权限。
 *
 * @param params 分页参数，页码从 1 开始，每页数量最大为 100。
 * @returns 当前页角色及分页信息。
 */
export const getRoleList = ({
  pageSize,
  ...params
}: RoleQueryParams): Res<RoleListResponse> =>
  http.get<RoleListResponse>(`${API_VERSION}/role/list`, {
    ...params,
    // 将前端分页参数转换为后端约定的字段名。
    page_size: pageSize
  });

/**
 * 获取单个角色的最新详情。
 * @param roleId 角色 ID。
 */
export const getRoleDetail = (roleId: RoleIdType): Res<RoleInfo> =>
  http.get<RoleInfo>(`${API_VERSION}/role/${roleId}/detail`);

export const getRolePermissionOptions = (
  roleId: RoleIdType
): Res<RolePermissionOptions> =>
  http.get<RolePermissionOptions>(
    `${API_VERSION}/role/${roleId}/permission-options`
  );

/**
 * 创建自定义角色，需要角色新增权限。
 * @param body 角色标识、显示名称、描述及启用状态。
 */
export const createRole = (body: RoleCreateBody): Res<RoleMutationResponse> =>
  http.post<RoleMutationResponse>(`${API_VERSION}/role/create`, body);

/**
 * 更新允许编辑的角色，需要角色更新权限。
 * @param roleId 角色 ID。
 * @param body 角色显示名称、描述及启用状态。
 */
export const updateRole = (
  roleId: RoleIdType,
  body: RoleUpdateBody
): Res<RoleMutationResponse> =>
  http.put<RoleMutationResponse>(`${API_VERSION}/role/${roleId}/update`, body);

/**
 * 删除未关联用户的角色，同时清理该角色自己的权限配置。
 * @param roleId 角色 ID，需要角色删除权限。
 */
export const deleteRole = (roleId: RoleIdType): Res<RoleMutationResponse> =>
  http.delete<RoleMutationResponse>(`${API_VERSION}/role/${roleId}/remove`);

/**
 * 获取角色已关联的权限，供设置弹窗回显当前选择。
 * @param roleId 角色 ID，需要角色查询权限。
 */
export const getRolePermissions = (
  roleId: RoleIdType
): Res<RolePermissionsResponse> =>
  http.get<RolePermissionsResponse>(
    `${API_VERSION}/role/${roleId}/permissions`
  );

/**
 * 一次保存完整角色权限集合，同时新增和移除关联。
 * @param roleId 可编辑角色的 ID，需要独立的角色授权权限。
 * @param body 完整权限 ID 列表；空列表表示清空关联。
 */
export const updateRolePermissions = (
  roleId: RoleIdType,
  body: RolePermissionsBody
): Res<RoleMutationResponse> =>
  http.put<RoleMutationResponse>(
    `${API_VERSION}/role/${roleId}/permissions`,
    body
  );

/**
 * 获取角色数据范围配置，需要角色查询或数据范围设置权限。
 * @param roleId 角色 ID。
 */
export const getRoleDataScope = (roleId: RoleIdType): Res<RoleDataScopeInfo> =>
  http.get<RoleDataScopeInfo>(`${API_VERSION}/role/${roleId}/data-scope`);

/**
 * 更新角色数据范围档位；CUSTOM 档需携带授权部门集合。
 * @param roleId 可编辑角色的 ID，需要角色数据范围设置权限。
 * @param body 目标档位与授权部门 ID 列表。
 */
export const updateRoleDataScope = (
  roleId: RoleIdType,
  body: RoleDataScopeUpdateBody
): Res<RoleMutationResponse> =>
  http.put<RoleMutationResponse>(
    `${API_VERSION}/role/${roleId}/data-scope`,
    body
  );

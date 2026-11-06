import type { PermissionIdType, Res } from '@/types/common';
import type {
  PermissionFormValues,
  PermissionInfo,
  PermissionListResponse,
  PermissionQueryParams,
  PermissionSuccessResponse
} from '@/types/permission';
import { http } from '@/utils/http';
import { API_VERSION } from './constant';
import type { PageBaseParams, PaginatedResponse } from '@/types/common';
import type { RoleInfo } from '@/types/role';

/** 分页查看引用该权限的角色，需要角色查询或角色授权能力。 */
export const getPermissionRoles = (
  permissionId: PermissionIdType,
  { page, pageSize }: PageBaseParams
): Res<PaginatedResponse<RoleInfo>> =>
  http.get(`${API_VERSION}/permission/${permissionId}/roles`, {
    page,
    page_size: pageSize
  });

/**
 * 获取全部权限详情（需要登录），供角色权限选择弹窗使用。
 *
 * @returns 按权限ID升序排列的权限详情数组。
 */
export const getPermissionList = (): Res<PermissionInfo[]> =>
  http.get<PermissionInfo[]>(`${API_VERSION}/permission/list`);

/** 按条件搜索权限并在后端分页。 */
export const getPermissionPage = ({
  pageSize,
  ...params
}: PermissionQueryParams): Res<PermissionListResponse> =>
  http.get<PermissionListResponse>(`${API_VERSION}/permission/page`, {
    ...params,
    page_size: pageSize
  });

/**
 * 根据权限ID读取详情，供查看和编辑时获取最新数据。
 *
 * @param permissionId - 权限唯一标识。
 * @returns 权限完整详情。
 */
export const getPermissionById = (
  permissionId: PermissionIdType
): Res<PermissionInfo> =>
  http.get<PermissionInfo>(`${API_VERSION}/permission/${permissionId}`);

/**
 * 创建权限并保存可编辑、可删除标记。
 *
 * @param body - 经过表单校验的权限数据。
 * @returns 创建后的权限完整详情。
 */
export const createPermission = (
  body: PermissionFormValues
): Res<PermissionInfo> =>
  http.post<PermissionInfo>(`${API_VERSION}/permission/create`, body);

/**
 * 更新指定权限的数据。
 *
 * @param permissionId - 待更新的权限唯一标识。
 * @param body - 经过表单校验的权限数据。
 * @returns 通用成功响应。
 */
export const updatePermission = (
  permissionId: PermissionIdType,
  body: PermissionFormValues
): Res<PermissionSuccessResponse> =>
  http.put<PermissionSuccessResponse>(
    `${API_VERSION}/permission/${permissionId}/update`,
    body
  );

/**
 * 删除未被角色引用的权限，使用中或受保护的权限由后端拒绝删除。
 *
 * @param permissionId - 待删除的权限唯一标识。
 * @returns 通用成功响应。
 */
export const removePermission = (
  permissionId: PermissionIdType
): Res<PermissionSuccessResponse> =>
  http.delete<PermissionSuccessResponse>(
    `${API_VERSION}/permission/${permissionId}/remove`
  );

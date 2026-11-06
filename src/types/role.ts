import type {
  BooleanQueryValue,
  PageBaseParams,
  PaginatedResponse,
  PermissionIdType,
  RoleIdType
} from './common';
import type { PermissionInfo } from './permission';

/** 角色列表中的角色信息，与后端 RoleResponse 对应。 */
export interface RoleInfo {
  id: RoleIdType;
  name: string;
  display_name: string;
  /** 角色描述，未配置时后端返回 null。 */
  description: string | null;
  is_active: boolean;
  /** 系统角色通过这两个标记限制编辑和删除。 */
  is_editable: boolean;
  is_deletable: boolean;
  /** 关联用户数量；有用户引用时禁止删除。 */
  user_count: number;
  /** ISO 8601 格式的创建和最后更新时间。 */
  created_at: string;
  updated_at: string;
}

/** 角色列表分页响应。 */
export type RoleListResponse = PaginatedResponse<RoleInfo>;

export interface RoleQueryParams extends PageBaseParams {
  keyword?: string;
  name?: string;
  display_name?: string;
  is_active?: BooleanQueryValue;
  is_editable?: BooleanQueryValue;
  is_deletable?: BooleanQueryValue;
}

/** 创建角色的请求数据，保护标记由后端设置。 */
export interface RoleCreateBody {
  name: string;
  display_name: string;
  description: string | null;
  is_active: boolean;
}

/** 角色标识创建后不可修改，其余字段可更新。 */
export type RoleUpdateBody = Omit<RoleCreateBody, 'name'>;

/** 角色写入接口沿用后端通用成功响应。 */
export interface RoleMutationResponse {
  detail: string;
}

/** 角色当前关联的权限，用于权限设置弹窗回显。 */
export interface RolePermissionsResponse {
  role_id: RoleIdType;
  permission_ids: PermissionIdType[];
}

/** 保存后应关联的完整权限集合；空数组表示取消全部关联。 */
export interface RolePermissionsBody {
  permission_ids: PermissionIdType[];
}

export interface RolePermissionOptions {
  role: RoleInfo;
  permissions: PermissionInfo[];
  permission_ids: PermissionIdType[];
  grantable_permission_ids: PermissionIdType[];
  editable: boolean;
}

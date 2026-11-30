import type {
  BooleanQueryValue,
  PageBaseParams,
  PaginatedResponse,
  RoleIdType
} from './common';
import type { Role } from './self';

/**
 * 用户列表展示项，与后端 UserInfoResponse 保持一致。
 */
export interface UserListItem {
  id: number;
  name: string;
  email: string;
  description: string | null;
  is_active: boolean;
  is_deletable: boolean;
  is_editable: boolean;
  /** 归属部门 ID，未分配部门时为 null。 */
  dept_id: number | null;
  /** 归属部门名称，未分配部门时为 null。 */
  dept_name: string | null;
}

/**
 * 用户列表分页响应，与后端 UserListResponse 保持一致。
 */
export type UserListResponse = PaginatedResponse<UserListItem>;

export interface UserQueryParams extends PageBaseParams {
  keyword?: string;
  name?: string;
  email?: string;
  is_active?: BooleanQueryValue;
}

/** 用户详情，不包含密码及密码哈希。 */
export interface UserDetail extends UserListItem {
  roles: Role[];
  created_at: string;
  updated_at: string;
}

/** 用户管理表单的公共写入字段。 */
export interface UserWriteBody {
  name: string;
  email: string;
  description: string | null;
  is_active: boolean;
}

/** 新增用户必须提供初始密码。 */
export interface UserCreateBody extends UserWriteBody {
  password: string;
}

/** 编辑用户不传 password 时，后端保留原密码。 */
export interface UserUpdateBody extends UserWriteBody {
  password?: string;
}

/** 保存后应关联的完整角色集合，后端校验账号及基础角色保护。 */
export interface UserRolesBody {
  role_ids: RoleIdType[];
}

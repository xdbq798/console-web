import type {
  BooleanQueryValue,
  PageBaseParams,
  PaginatedResponse,
  PermissionIdType
} from '@/types/common';

/**
 * 权限列表中的详情数据，与后端 PermissionInfoResponse 保持一致。
 */
export interface PermissionInfo {
  /** 权限唯一标识。 */
  id: PermissionIdType;
  /** 权限编码，例如 api:user:get 或 menu:user。 */
  name: string;
  /** 权限显示名称。 */
  display_name: string;
  /** 权限描述，未设置时为 null。 */
  description: string | null;
  /** 是否允许删除该权限。 */
  is_deletable: boolean;
  /** 是否允许编辑该权限。 */
  is_editable: boolean;
  /** 引用角色数量；有引用时必须先解除关联才能删除。 */
  role_count: number;
  /** ISO 8601 格式的创建时间。 */
  created_at: string;
  /** ISO 8601 格式的最后更新时间。 */
  updated_at: string;
}

/** 权限列表的服务端查询条件。 */
export interface PermissionQueryParams extends PageBaseParams {
  keyword?: string;
  name?: string;
  display_name?: string;
  is_editable?: BooleanQueryValue;
  is_deletable?: BooleanQueryValue;
}

export type PermissionListResponse = PaginatedResponse<PermissionInfo>;

/** 权限新增和编辑表单提交的数据。 */
export interface PermissionFormValues {
  /** 唯一权限编码，最多 128 个字符。 */
  name: string;
  /** 显示名称，最多 256 个字符。 */
  display_name: string;
  /** 可选描述，提交 null 表示清空。 */
  description: string | null;
  /** 是否允许后续编辑。 */
  is_editable: boolean;
  /** 是否允许后续删除。 */
  is_deletable: boolean;
}

/** 后端更新或删除成功时返回的通用结构。 */
export interface PermissionSuccessResponse {
  detail: string;
}

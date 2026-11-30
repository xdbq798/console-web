// 定义通用响应类型
export type Res<T = unknown> = Promise<T>;

export type UserIdType = string | number;

export type RoleIdType = string | number;

export type PermissionIdType = string | number;
export type DepartmentIdType = string | number;
/** 自增整数主键的通用类型（订单等业务表）。 */
export type IdType = string | number;

export interface PageBaseParams {
  page: number;
  pageSize: number;
}

/** Select 使用字符串值；接口也接受直接传入的布尔值。 */
export type BooleanQueryValue = boolean | 'true' | 'false';

/** 与后端分页接口保持一致的通用响应结构。 */
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  /** 后端使用下划线命名的每页数量。 */
  page_size: number;
  total_pages: number;
}

import type { DepartmentIdType, RoleIdType } from './common';

/** 部门节点信息，与后端 DepartmentResponse 对应。 */
export interface DepartmentInfo {
  id: DepartmentIdType;
  name: string;
  parent_id: DepartmentIdType | null;
  /** 物化路径，如 /1/5/12/。 */
  path: string;
  is_active: boolean;
  is_editable: boolean;
  is_deletable: boolean;
  /** 直接归属的用户数。 */
  user_count: number;
  created_at: string;
  updated_at: string;
}

/** 部门树节点（后端返回完整嵌套结构）。 */
export interface DepartmentTreeNode extends DepartmentInfo {
  children: DepartmentTreeNode[];
}

/** 创建部门请求；parent_id 为空表示根部门。 */
export interface DepartmentCreateBody {
  name: string;
  parent_id: DepartmentIdType | null;
  is_active: boolean;
}

/** 更新部门请求；parent_id 变更表示移动子树。 */
export type DepartmentUpdateBody = DepartmentCreateBody;

/** 部门写入接口沿用后端通用成功响应。 */
export interface DepartmentMutationResponse {
  detail: string;
}

/** 角色数据范围档位，与后端 DataScope 枚举一致。 */
export type DataScopeType =
  | 'ALL'
  | 'CUSTOM'
  | 'DEPT_AND_CHILD'
  | 'DEPT'
  | 'SELF';

/** 角色数据范围配置响应。 */
export interface RoleDataScopeInfo {
  role_id: RoleIdType;
  data_scope: DataScopeType;
  /** CUSTOM 档授权部门 ID。 */
  dept_ids: DepartmentIdType[];
  /** 操作者可授予的档位（从窄到宽排序）。 */
  grantable_scopes: DataScopeType[];
  editable: boolean;
}

/** 更新角色数据范围请求。 */
export interface RoleDataScopeUpdateBody {
  data_scope: DataScopeType;
  /** CUSTOM 档必填且非空。 */
  dept_ids: DepartmentIdType[];
}

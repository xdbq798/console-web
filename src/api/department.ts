import type { Res } from '@/types/common';
import type {
  DepartmentCreateBody,
  DepartmentInfo,
  DepartmentTreeNode,
  DepartmentUpdateBody,
  DepartmentMutationResponse
} from '@/types/department';
import { http } from '@/utils/http';
import { API_VERSION } from './constant';

/** 获取完整部门树，需要部门查询权限。 */
export const getDepartmentTree = (): Res<DepartmentTreeNode[]> =>
  http.get<DepartmentTreeNode[]>(`${API_VERSION}/department/tree`);

/** 创建部门节点，需要部门新增权限。 */
export const createDepartment = (
  body: DepartmentCreateBody
): Res<DepartmentMutationResponse> =>
  http.post<DepartmentMutationResponse>(
    `${API_VERSION}/department/create`,
    body
  );

/** 更新/移动部门节点，需要部门编辑权限。 */
export const updateDepartment = (
  departmentId: DepartmentInfo['id'],
  body: DepartmentUpdateBody
): Res<DepartmentMutationResponse> =>
  http.put<DepartmentMutationResponse>(
    `${API_VERSION}/department/${departmentId}/update`,
    body
  );

/** 删除部门节点（须无子部门且无用户归属），需要部门删除权限。 */
export const deleteDepartment = (
  departmentId: DepartmentInfo['id']
): Res<DepartmentMutationResponse> =>
  http.delete<DepartmentMutationResponse>(
    `${API_VERSION}/department/${departmentId}/remove`
  );

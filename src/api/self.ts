import type { Res } from '@/types/common';
import type { UserInfo } from '@/types/self';
import { http } from '@/utils/http';
import { API_VERSION } from './constant';

/**
 * 获取当前登录用户的信息
 */
export const getCurrentUser = (handleError = true): Res<UserInfo> =>
  http.get(`${API_VERSION}/self/current`, undefined, { handleError });

export interface UpdateCurrentUserBody {
  name: string;
  description: string;
}

/**
 * 更新当前登录用户的名称和描述
 * @param body - 当前用户的姓名和个人简介。
 */
export const updateCurrentUser = (body: UpdateCurrentUserBody): Res =>
  http.put(`${API_VERSION}/self/update-current`, body);

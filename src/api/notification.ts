import type { Res } from '@/types/common';
import type {
  NoticeCreateBody,
  NoticeDetail,
  NoticeListResponse,
  NoticeQueryParams
} from '@/types/notification';
import { http } from '@/utils/http';
import { API_VERSION } from './constant';

/**
 * 发送一条测试系统通知（推送给当前登录用户），验证 WebSocket 推送链路。
 */
export const sendSelfTestNotification = (): Res<{ detail: string }> =>
  http.post(`${API_VERSION}/notifications/self-test`);

/**
 * 创建一条发布通知，到达发布时间后全员广播（需要 api:notifications:create）。
 * @param body - 标题、正文、级别及计划发布时间。
 */
export const createNotice = (body: NoticeCreateBody): Res<NoticeDetail> =>
  http.post<NoticeDetail>(`${API_VERSION}/notifications`, body);

/**
 * 获取通知列表（登录即可；普通用户仅返回已发布，pageSize 转换为 page_size）。
 */
export const getNoticeList = ({
  pageSize,
  ...params
}: NoticeQueryParams): Res<NoticeListResponse> =>
  http.get<NoticeListResponse>(`${API_VERSION}/notifications`, {
    ...params,
    page_size: pageSize
  });

/**
 * 获取通知完整内容，详情页数据源（登录即可；未发布通知仅管理员可见）。
 */
export const getNoticeById = (id: string): Res<NoticeDetail> =>
  http.get<NoticeDetail>(`${API_VERSION}/notifications/${id}`);

/**
 * 撤销一条尚未广播的待发布通知（需要 api:notifications:delete）。
 */
export const cancelNotice = (id: string): Res<{ detail: string }> =>
  http.delete<{ detail: string }>(`${API_VERSION}/notifications/${id}`);

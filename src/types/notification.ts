import type { PageBaseParams, PaginatedResponse } from './common';

/** 通知级别，与后端 NotificationPayload.level 对齐（决定弹窗样式）。 */
export type NoticeLevel = 'info' | 'success' | 'warning' | 'error';

/** pending = 待发布（仅管理员可见）；published = 已广播。 */
export type NoticeStatus = 'pending' | 'published';

/** 通知列表项；id 与 WS 推送载荷 id 同源。 */
export interface NoticeItem {
  id: string;
  title: string;
  level: NoticeLevel;
  status: NoticeStatus;
  publish_at: string;
  published_at: string | null;
  created_at: string;
  creator_name: string | null;
}

/** 通知详情：包含完整正文。 */
export interface NoticeDetail extends NoticeItem {
  content: string;
  updated_at: string;
}

export type NoticeListResponse = PaginatedResponse<NoticeItem>;

export interface NoticeQueryParams extends PageBaseParams {
  status?: NoticeStatus;
}

/** 创建发布通知请求体；publish_at 为 ISO 8601 字符串。 */
export interface NoticeCreateBody {
  title: string;
  content: string;
  level: NoticeLevel;
  publish_at: string;
}

import type { Res } from '@/types/common';
import { http } from '@/utils/http';
import { API_VERSION } from './constant';

/**
 * 发送一条测试系统通知（推送给当前登录用户），验证 WebSocket 推送链路。
 */
export const sendSelfTestNotification = (): Res<{ detail: string }> =>
  http.post(`${API_VERSION}/notifications/self-test`);

import { notification } from '@/utils/antd-global';
import { useEffect } from 'react';
import { disconnectSocket, ensureSocket } from '@/utils/socket';
import { clearAllStorage, isAuthSuspended } from '@/utils/storage';

/** 后端 "notice" / "force_logout" 事件的推送载荷，与 console_server 的 NotificationPayload 对应。 */
export interface NoticePayload {
  id: string;
  title: string;
  content: string;
  level: 'info' | 'success' | 'warning' | 'error';
  created_at: string;
}

/**
 * 系统通知：登录后建立 WebSocket 连接并订阅 "notice" 事件，
 * 收到推送即弹出 antd 通知。卸载（退出登录）时断开连接。
 *
 * 额外订阅 "force_logout"（账号被管理员停用）：弹出错误通知后
 * 清除凭证并跳转登录页；跨标签页由 storage 广播自动同步退出。
 */
export default function SystemNotification() {
  useEffect(() => {
    const socket = ensureSocket();
    if (!socket) return;

    const onNotice = (data: NoticePayload) => {
      notification[data.level ?? 'info']({
        message: data.title,
        description: data.content,
        key: data.id,
        placement: 'topRight'
      });
    };

    const onForceLogout = (data: NoticePayload) => {
      // 防止重复事件触发多次登出流程
      if (isAuthSuspended()) return;
      notification.error({
        message: data.title,
        description: data.content,
        key: data.id,
        placement: 'topRight',
        duration: 0
      });
      // 清凭证：触发 session-ended（Redux 清空）并向其他标签页广播退出
      clearAllStorage();
      // 主动断开 WS，避免带着失效 token 重连
      disconnectSocket();
      // 稍作停留让用户看到停用通知，再回到登录页
      window.setTimeout(() => window.location.replace('/login'), 1500);
    };

    socket.on('notice', onNotice);
    socket.on('force_logout', onForceLogout);
    return () => {
      socket.off('notice', onNotice);
      socket.off('force_logout', onForceLogout);
      // 组件卸载意味着退出登录，释放整个连接
      disconnectSocket();
    };
  }, []);

  return null;
}

import { io, type Socket } from 'socket.io-client';
import { getToken } from './storage';

/**
 * Socket.IO 连接单例。
 *
 * - 连接建立在登录后的页面内（SystemNotification 挂载时触发）；
 *   token 通过 auth 负载传递（浏览器握手无法携带自定义 header）。
 * - 同源连接走 vite 代理 / 生产反向代理，无跨域问题。
 * - 断线重连、心跳由 socket.io 自带；退出登录时主动断开。
 */

let socket: Socket | null = null;

/** 获取已连接的 Socket；未登录时返回 null。 */
export const ensureSocket = (): Socket | null => {
  const token = getToken();
  if (!token) return null;

  if (!socket) {
    socket = io('/', {
      path: import.meta.env.VITE_SOCKET_PATH || '/socket.io',
      auth: { token },
      reconnectionDelayMax: 10000,
      // websocket 优先，失败降级轮询
      transports: ['websocket', 'polling']
    });
    socket.on('connect_error', error => {
      // token 失效等认证失败由服务端拒绝连接，这里只记录便于排查
      console.warn('[socket] 连接失败：', error.message);
    });
  } else if (!socket.connected) {
    // 断线重连场景：更新 auth 负载中的最新 token
    socket.auth = { token };
    socket.connect();
  }
  return socket;
};

/** 退出登录时断开并释放连接。 */
export const disconnectSocket = (): void => {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
};

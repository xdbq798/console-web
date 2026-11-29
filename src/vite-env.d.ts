/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 应用名称 */
  readonly VITE_APP_TITLE?: string;
  /** 当前环境标识：dev / test / pre / prod（与后端 ENV 一一对应） */
  readonly VITE_APP_ENV?: 'dev' | 'test' | 'pre' | 'prod';
  /** API 基础路径，默认 /api（同源反向代理） */
  readonly VITE_API_BASE_URL?: string;
  /** Socket.IO 路径，默认 /socket.io */
  readonly VITE_SOCKET_PATH?: string;
  /** 仅开发模式：vite 代理目标（对应后端 .env.dev 的地址） */
  readonly VITE_PROXY_TARGET?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

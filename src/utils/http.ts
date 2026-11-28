import { message } from '@/utils/antd-global';
import { API_PREFIX } from '@/config';
import { withSessionLock } from './auth-lock';
import {
  clearAllStorage,
  getToken,
  setToken,
  getAuthGeneration,
  isAuthSuspended
} from './storage';
interface FetchOptions extends RequestInit {
  showLoading?: boolean;
  handleError?: boolean;
  isStreaming?: boolean;
}

export class HttpError extends Error {
  readonly status: number;
  readonly details?: Record<string, unknown>;
  constructor(
    status: number,
    detail: string,
    details?: Record<string, unknown>
  ) {
    super(detail);
    this.status = status;
    this.details = details;
  }
}

let loadingCount = 0;
let hideLoading: () => void = () => {};

const showLoading = (show: boolean) => {
  if (show) {
    if (loadingCount === 0) {
      hideLoading = message.loading('loading...', 0);
    }
    loadingCount++;
  } else {
    loadingCount--;
    if (loadingCount <= 0) {
      loadingCount = 0;
      hideLoading();
    }
  }
};

let refreshPromise: Promise<string> | null = null;

const refreshToken = async (): Promise<string> => {
  const generation = getAuthGeneration();
  const token = await withSessionLock(async signal => {
    if (generation !== getAuthGeneration() || isAuthSuspended()) {
      throw new HttpError(401, 'Session ended');
    }
    const response = await fetch(`${API_PREFIX}/auth/refresh`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Protection': '1' },
      signal,
      cache: 'no-store'
    });
    const data = await response.json().catch(() => ({}));
    // 已退出时丢弃迟到的刷新结果，不允许重新写入内存凭证。
    if (generation !== getAuthGeneration() || isAuthSuspended()) {
      throw new HttpError(401, 'Session ended');
    }
    if (!response.ok) {
      if ([401, 403].includes(response.status)) clearAllStorage();
      throw new HttpError(
        response.status,
        data.detail || 'Failed to refresh token'
      );
    }
    if (typeof data.access_token !== 'string' || !data.access_token) {
      throw new HttpError(502, 'Invalid refresh response');
    }
    return data.access_token;
  });
  if (generation !== getAuthGeneration() || isAuthSuspended()) {
    throw new HttpError(401, 'Session ended');
  }
  setToken(token);
  return token;
};

const sharedRefresh = (): Promise<string> => {
  refreshPromise ??= refreshToken().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
};

/**
 * 强制刷新 access_token，供绕过 http 封装的二进制请求（如分片上传）复用 401 刷新链路。
 */
export const forceRefreshToken = (): Promise<string> => {
  if (isAuthSuspended()) throw new HttpError(401, 'Session ended');
  return sharedRefresh();
};

// 页面重载后由 HttpOnly Cookie 恢复会话。
export const ensureSession = async (): Promise<string> => {
  const token = getToken();
  if (token) return token;
  if (isAuthSuspended()) throw new HttpError(401, 'Session ended');
  return sharedRefresh();
};

export const logoutSession = async (): Promise<unknown> => {
  const token = getToken();
  clearAllStorage();
  // 等待已经发出的刷新响应，再让服务端撤销会话并删除 Cookie。
  await refreshPromise?.catch(() => undefined);
  return withSessionLock(async signal => {
    const response = await fetch(`${API_PREFIX}/auth/logout`, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      signal,
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Protection': '1',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    });
    return responseInterceptor(response, false);
  });
};

// 请求拦截器
const requestInterceptor = (
  url: string,
  options: FetchOptions
): FetchOptions => {
  const headers = new Headers(options.headers);

  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (/^\/auth\/(login|refresh|logout|logout-all)$/.test(url)) {
    headers.set('X-CSRF-Protection', '1');
  }
  const token = getToken();

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  return {
    ...options,
    credentials: 'same-origin',
    headers
  };
};

// 响应拦截器
const responseInterceptor = async (
  response: Response,
  isStreaming: boolean
) => {
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const details =
      data.detail &&
      typeof data.detail === 'object' &&
      !Array.isArray(data.detail)
        ? (data.detail as Record<string, unknown>)
        : undefined;
    throw new HttpError(
      response.status,
      typeof data.detail === 'string'
        ? data.detail
        : typeof details?.message === 'string'
          ? details.message
          : `HTTP ${response.status} - ${response.statusText}`,
      details
    );
  }

  if (isStreaming) return response;

  const data = await response.json();
  return data;
};

// 核心请求方法（支持自动重试）
const performRequest = async <T>(
  method: string,
  url: string,
  body: unknown = null,
  options: FetchOptions = {},
  retried = false
): Promise<T> => {
  const {
    showLoading: showLoadingOption = false,
    handleError = true,
    isStreaming = false,
    ...fetchOptions
  } = options;

  let config: FetchOptions = { method, ...fetchOptions };
  if (body !== null) {
    config.body = JSON.stringify(body);
  }

  config = requestInterceptor(url, config);
  const attemptedToken = getToken();

  try {
    if (showLoadingOption) showLoading(true);

    const response = await fetch(`${API_PREFIX}${url}`, config);

    // 处理 401：access_token 过期
    if (response.status === 401 && !retried && !url.startsWith('/auth/')) {
      if (showLoadingOption) showLoading(false);
      try {
        // 较慢的旧请求也可能返回 401；已有新令牌时直接重试，避免再次轮换。
        if (!getToken() || getToken() === attemptedToken) await sharedRefresh();
      } catch (error) {
        if (error instanceof HttpError && [401, 403].includes(error.status)) {
          window.location.replace('/login');
        }
        throw error;
      }
      return performRequest<T>(method, url, body, options, true);
    }
    if (response.status === 403 && !url.endsWith('/self/current')) {
      window.dispatchEvent(new Event('authorization-invalidated'));
    }

    const result = await responseInterceptor(response, isStreaming);
    // 所有授权相关写入入口统一触发同步，包括解除关联、停用及删除。
    if (method !== 'GET' && /^\/v\d+\/(role|permission|user)\//.test(url)) {
      window.dispatchEvent(new Event('authorization-invalidated'));
    }
    if (showLoadingOption) showLoading(false);
    return result;
  } catch (error: unknown) {
    if (showLoadingOption) showLoading(false);

    if (handleError) {
      message.error(error instanceof Error ? error.message : (error as string));
    }

    throw error;
  }
};

// 导出 http 工具
export const http = {
  get: <T = unknown>(
    url: string,
    params?: Record<string, unknown>,
    options: FetchOptions = {}
  ) => {
    const searchParams = new URLSearchParams();
    Object.entries(params ?? {}).forEach(([name, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        searchParams.set(name, String(value));
      }
    });
    const queryString = searchParams.size ? `?${searchParams.toString()}` : '';
    return performRequest<T>('GET', `${url}${queryString}`, null, options);
  },

  post: <T = unknown>(
    url: string,
    body?: unknown,
    options: FetchOptions = {}
  ) =>
    /^\/auth\/(login|logout-all)$/.test(url)
      ? withSessionLock(signal =>
          performRequest<T>('POST', url, body, { ...options, signal })
        )
      : performRequest<T>('POST', url, body, options),

  put: <T = unknown>(url: string, body?: unknown, options: FetchOptions = {}) =>
    performRequest<T>('PUT', url, body, options),

  delete: <T = unknown>(url: string, options: FetchOptions = {}) =>
    performRequest<T>('DELETE', url, null, options)
};

import { http } from './http';

/** 完整的 SSE 事件。data 保留原始文本，由业务层决定是否解析 JSON。 */
export interface StreamEvent {
  event: string;
  data: string;
}

export interface StreamRequestOptions<T> {
  /** 默认 POST；GET 请求使用 params，POST 请求使用 body。 */
  method?: 'GET' | 'POST';
  params?: Record<string, unknown>;
  body?: unknown;
  headers?: HeadersInit;
  signal?: AbortSignal;
  /** 返回 undefined 继续读取；返回结果则正常结束，可用于识别业务完成事件。 */
  onEvent: (event: StreamEvent) => T | undefined | Promise<T | undefined>;
}

/**
 * 发起流式请求并逐个交付完整的 SSE 事件。
 * 登录凭证、HTTP 错误、401 刷新和 403 权限同步复用 http 工具。
 * 收到响应后只消费当前连接，中途错误直接向上传递，避免重复执行生成任务。
 * @returns onEvent 在业务完成事件中返回的结果。
 */
export async function requestStream<T>(
  url: string,
  {
    method = 'POST',
    params,
    body,
    headers,
    signal,
    onEvent
  }: StreamRequestOptions<T>
): Promise<T> {
  // 已取消的操作不再发起网络请求。
  signal?.throwIfAborted();
  const requestHeaders = new Headers(headers);
  requestHeaders.set('Accept', 'text/event-stream');
  const options = {
    isStreaming: true,
    // 由页面展示错误，避免 http 弹窗与页面提示重复出现。
    handleError: false,
    headers: requestHeaders,
    signal
  };
  const response =
    method === 'GET'
      ? await http.get<Response>(url, params, options)
      : await http.post<Response>(url, body, options);

  return readEventStream(response, onEvent, signal);
}

async function readEventStream<T>(
  response: Response,
  onEvent: StreamRequestOptions<T>['onEvent'],
  signal?: AbortSignal
): Promise<T> {
  const contentType = response.headers
    .get('content-type')
    ?.split(';', 1)[0]
    .trim()
    .toLowerCase();
  if (!response.body || contentType !== 'text/event-stream') {
    await response.body?.cancel().catch(() => undefined);
    throw new Error('服务返回了无效的流式响应');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let skipLeadingLF = false;
  let event = 'message';
  let data: string[] = [];

  const consumeLine = (line: string) => {
    // 空行才标记一个事件完整结束；多行 data 按 SSE 规则用换行连接。
    if (line === '') {
      const frame = { event: event || 'message', data: data.join('\n') };
      const hasData = data.length > 0;
      event = 'message';
      data = [];
      return hasData ? onEvent(frame) : undefined;
    }
    if (line.startsWith(':')) return; // SSE 注释及心跳不交给业务处理。
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'event') event = value;
    if (field === 'data') data.push(value);
  };

  // 主动取消 reader，让正在等待数据的 read() 及时结束。
  const abort = () => {
    void reader.cancel(signal?.reason).catch(() => undefined);
  };
  signal?.addEventListener('abort', abort, { once: true });
  try {
    while (true) {
      signal?.throwIfAborted();
      const { value, done } = await reader.read();
      signal?.throwIfAborted();
      // 保留解码状态，避免中文或 emoji 被网络分片截断后出现乱码。
      let chunk = decoder.decode(value, { stream: !done });
      if (skipLeadingLF && chunk.length) {
        // 上一片已按 CR 结束一行；下一片若以 LF 开头，它只是同一个 CRLF 的后半段。
        if (chunk.startsWith('\n')) chunk = chunk.slice(1);
        skipLeadingLF = false;
      }
      buffer += chunk;
      let end;
      while ((end = buffer.search(/[\r\n]/)) !== -1) {
        const carriageReturn = buffer[end] === '\r';
        // CR 本身就是合法换行，立即交付完整事件，不等待下一片或连接关闭。
        skipLeadingLF = carriageReturn && end === buffer.length - 1;
        const line = buffer.slice(0, end);
        const separatorLength =
          carriageReturn && buffer[end + 1] === '\n' ? 2 : 1;
        buffer = buffer.slice(end + separatorLength);
        // 一片网络数据可能包含多个事件，取消后不再交付后面的事件。
        signal?.throwIfAborted();
        const result = await consumeLine(line);
        signal?.throwIfAborted();
        if (result !== undefined) return result;
      }
      if (done) {
        // EOF 和未闭合事件都不能冒充业务完成，必须收到 onEvent 返回的结果。
        throw new Error('流式响应中断，请重新发送');
      }
    }
  } finally {
    // 成功、失败、取消或回调抛错时都释放读取锁和连接。
    signal?.removeEventListener('abort', abort);
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

import type { StreamEvent } from './request-stream';

export interface ChatCompletion {
  finish_reason: string | null;
  usage?: { total_tokens?: number } | null;
}

/** 只解释聊天协议；网络请求、SSE 分片及连接清理统一由 requestStream 处理。 */
export function handleChatStreamEvent(
  { event, data }: StreamEvent,
  onDelta: (content: string) => void
): ChatCompletion | undefined {
  let payload;
  try {
    payload = JSON.parse(data);
  } catch {
    throw new Error('AI 服务返回了无效的数据');
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('AI 服务返回了无效的数据');
  }
  if (event === 'error') {
    throw new Error(
      typeof payload.message === 'string' ? payload.message : '生成中断，请重试'
    );
  }
  if (event === 'delta') {
    if (typeof payload.content !== 'string') {
      throw new Error('AI 服务返回了无效的数据');
    }
    onDelta(payload.content);
  }
  // 仅 done 返回结果，其他事件返回 undefined，通知通用方法继续读取。
  if (event === 'done') return payload as ChatCompletion;
}

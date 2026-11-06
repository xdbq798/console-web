import {
  handleChatStreamEvent,
  type ChatCompletion
} from '@/utils/chat-stream';
import { requestStream } from '@/utils/request-stream';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** 发送聊天消息；文本片段实时回调，完成信息通过 Promise 返回。 */
export function streamChat(
  messages: ChatMessage[],
  onDelta: (content: string) => void,
  signal: AbortSignal
): Promise<ChatCompletion> {
  return requestStream<ChatCompletion>('/v1/chat/stream', {
    body: { messages },
    signal,
    onEvent: event => handleChatStreamEvent(event, onDelta)
  });
}

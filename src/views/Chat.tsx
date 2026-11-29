import { streamChat, type ChatMessage } from '@/api/chat';
import ChatMarkdown from '@/components/ChatMarkdown';
import useEmotionCss from '@/hooks/useEmotionCss';
import {
  PlusOutlined,
  RobotOutlined,
  SendOutlined,
  StopOutlined,
  UserOutlined
} from '@ant-design/icons';
import {
  Alert,
  Avatar,
  Button,
  Card,
  Empty,
  Input,
  Space,
  Spin,
  Typography
} from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface Turn {
  id: string;
  prompt: string;
  reply: string;
  status: 'pending' | 'complete' | 'stopped' | 'error';
}

export default function Chat() {
  const { t } = useTranslation();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [generating, setGenerating] = useState(false);
  const active = useRef<AbortController | null>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const followOutput = useRef(true);
  const chatCss = useEmotionCss(({ token }) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: token.margin,
    '@keyframes chat-fade-in': {
      from: { opacity: 0, transform: 'translateY(6px)' },
      to: { opacity: 1, transform: 'translateY(0)' }
    },
    '.chat-log': {
      height: 'max(320px, calc(100dvh - 390px))',
      overflowY: 'auto',
      overscrollBehavior: 'contain',
      paddingInline: token.paddingXS,
      '&::-webkit-scrollbar': { width: 6 },
      '&::-webkit-scrollbar-track': { background: 'transparent' },
      '&::-webkit-scrollbar-thumb': {
        borderRadius: 3,
        background: token.colorFill,
        '&:hover': { background: token.colorFillSecondary }
      }
    },
    '.chat-empty': {
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      height: '100%'
    },
    '.chat-turn': { animation: 'chat-fade-in 0.24s ease-out' },
    '.chat-message': {
      display: 'flex',
      gap: token.marginSM,
      marginBottom: token.marginSM,
      '&.chat-user': { flexDirection: 'row-reverse' }
    },
    '.chat-avatar': { flexShrink: 0 },
    '.chat-avatar-bot': { background: token.colorPrimary },
    '.chat-avatar-user': {
      color: token.colorTextSecondary,
      background: token.colorBgContainer,
      border: `1px solid ${token.colorSplit}`
    },
    '.chat-bubble': {
      minWidth: 0,
      maxWidth: '82%',
      padding: `${token.paddingSM}px ${token.padding}px`,
      borderRadius: token.borderRadiusLG,
      overflowWrap: 'anywhere',
      lineHeight: 1.7
    },
    '.chat-bubble-assistant': {
      flex: '0 1 auto',
      background: token.colorBgContainer,
      border: `1px solid ${token.colorSplit}`,
      boxShadow: token.boxShadowTertiary,
      borderBottomLeftRadius: 4
    },
    '.chat-bubble-user': {
      flex: '0 1 auto',
      whiteSpace: 'pre-wrap',
      background: token.colorPrimary,
      color: token.colorTextLightSolid,
      borderBottomRightRadius: 4
    },
    '.chat-status': { marginTop: token.marginSM },
    '.chat-actions': {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: token.marginSM
    }
  }));

  useEffect(() => {
    const cancel = () => active.current?.abort();
    window.addEventListener('session-ended', cancel);
    return () => {
      window.removeEventListener('session-ended', cancel);
      active.current?.abort();
      active.current = null;
    };
  }, []);

  useEffect(() => {
    if (followOutput.current && scrollArea.current) {
      scrollArea.current.scrollTop = scrollArea.current.scrollHeight;
    }
  }, [turns]);

  const send = async () => {
    const prompt = draft.trim();
    if (!prompt || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const id = crypto.randomUUID();
    // 只把完整轮次传入下一轮，失败和停止的回复保留展示。限制上下文大小。
    const history: ChatMessage[] = [];
    let length = prompt.length;
    for (const turn of turns
      .filter(item => item.status === 'complete')
      .slice(-20)
      .reverse()) {
      if (!turn.reply.trim() || turn.reply.length > 16000) break;
      length += turn.prompt.length + turn.reply.length;
      if (length > 64000) break;
      history.unshift(
        { role: 'user', content: turn.prompt },
        { role: 'assistant', content: turn.reply }
      );
    }
    history.push({ role: 'user', content: prompt });
    setTurns(previous => [
      ...previous,
      { id, prompt, reply: '', status: 'pending' }
    ]);
    setDraft('');
    setError('');
    setNotice('');
    setGenerating(true);
    followOutput.current = true;
    const update = (patch: Partial<Turn>) => {
      if (active.current === controller) {
        setTurns(previous =>
          previous.map(turn => (turn.id === id ? { ...turn, ...patch } : turn))
        );
      }
    };
    try {
      const completion = await streamChat(
        history,
        content => {
          if (active.current === controller && !controller.signal.aborted) {
            setTurns(previous =>
              previous.map(turn =>
                turn.id === id ? { ...turn, reply: turn.reply + content } : turn
              )
            );
          }
        },
        controller.signal
      );
      controller.signal.throwIfAborted();
      update({ status: 'complete' });
      if (active.current === controller) {
        if (completion.finish_reason === 'length')
          setNotice(t('chat.truncated'));
        if (completion.finish_reason === 'content_filter')
          setNotice(t('chat.filtered'));
      }
    } catch (failure) {
      update({ status: controller.signal.aborted ? 'stopped' : 'error' });
      if (active.current === controller && !controller.signal.aborted) {
        setError(
          failure instanceof Error ? failure.message : t('chat.failure')
        );
        setDraft(prompt);
      }
    } finally {
      if (active.current === controller) {
        active.current = null;
        setGenerating(false);
      }
    }
  };

  return (
    <Card
      title={t('chat.title')}
      extra={
        <Button
          icon={<PlusOutlined />}
          disabled={generating}
          onClick={() => {
            setTurns([]);
            setError('');
            setNotice('');
            setDraft('');
          }}
        >
          {t('chat.new')}
        </Button>
      }
    >
      <div className={chatCss}>
        <div
          className="chat-log"
          ref={scrollArea}
          role="log"
          aria-label={t('chat.title')}
          aria-busy={generating}
          onScroll={() => {
            const area = scrollArea.current;
            if (area)
              followOutput.current =
                area.scrollHeight - area.scrollTop - area.clientHeight < 80;
          }}
        >
          {!turns.length && (
            <div className="chat-empty">
              <Empty
                image={<RobotOutlined style={{ fontSize: 56 }} />}
                description={t('chat.empty')}
              />
            </div>
          )}
          {turns.map(turn => (
            <div key={turn.id} className="chat-turn">
              <div className="chat-message chat-user">
                <Avatar
                  className="chat-avatar chat-avatar-user"
                  icon={<UserOutlined />}
                />
                <div className="chat-bubble chat-bubble-user">
                  {turn.prompt}
                </div>
              </div>
              <div className="chat-message">
                <Avatar
                  className="chat-avatar chat-avatar-bot"
                  icon={<RobotOutlined />}
                />
                <div className="chat-bubble chat-bubble-assistant">
                  <ChatMarkdown
                    content={turn.reply}
                    streaming={turn.status === 'pending'}
                  />
                  {turn.status === 'pending' && (
                    <Space className="chat-status">
                      <Spin size="small" />
                      <Typography.Text type="secondary">
                        {t('chat.generating')}
                      </Typography.Text>
                    </Space>
                  )}
                  {turn.status === 'stopped' && (
                    <Typography.Text type="secondary" className="chat-status">
                      {t('chat.stopped')}
                    </Typography.Text>
                  )}
                  {turn.status === 'error' && (
                    <Typography.Text type="danger" className="chat-status">
                      {t('chat.interrupted')}
                    </Typography.Text>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
        {error && <Alert type="error" showIcon title={error} />}
        {notice && <Alert type="info" showIcon title={notice} />}
        <Input.TextArea
          value={draft}
          onChange={event => setDraft(event.target.value)}
          placeholder={t('chat.placeholder')}
          aria-label={t('chat.placeholder')}
          maxLength={16000}
          showCount
          disabled={generating}
          autoSize={{ minRows: 3, maxRows: 8 }}
          onKeyDown={event => {
            if (
              event.key === 'Enter' &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              void send();
            }
          }}
        />
        <div className="chat-actions">
          <Typography.Text type="secondary">{t('chat.hint')}</Typography.Text>
          {generating ? (
            <Button
              icon={<StopOutlined />}
              onClick={() => active.current?.abort()}
            >
              {t('chat.stop')}
            </Button>
          ) : (
            <Button
              type="primary"
              icon={<SendOutlined />}
              disabled={!draft.trim()}
              onClick={() => void send()}
            >
              {t('chat.send')}
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

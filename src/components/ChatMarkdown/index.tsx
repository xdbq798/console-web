import useEmotionCss from '@/hooks/useEmotionCss';
import XMarkdown, {
  type ComponentProps,
  type StreamingOption,
  type XMarkdownProps
} from '@ant-design/x-markdown';
import Latex from '@ant-design/x-markdown/plugins/Latex';
import { Typography } from 'antd';
import hljs from 'highlight.js';
import { memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

interface ChatMarkdownProps {
  content: string;
  streaming: boolean;
}

function Code({ children, block, lang, className }: ComponentProps) {
  const { t } = useTranslation();
  const code = typeof children === 'string' ? children : '';
  const language = lang?.trim().split(/\s+/, 1)[0]?.toLowerCase() || 'text';
  const highlighted = useMemo(() => {
    if (!block || !hljs.getLanguage(language)) return undefined;
    try {
      return hljs.highlight(code, { language, ignoreIllegals: true }).value;
    } catch {
      // 未知语言或尚未写完的代码仍然展示为纯文本。
      return undefined;
    }
  }, [block, code, language]);

  if (!block) return <code className={className}>{children}</code>;

  return (
    <div className="chat-code-block">
      <div className="chat-code-header">
        <Typography.Text type="secondary">{language}</Typography.Text>
        <Typography.Text
          copyable={{
            text: code,
            tooltips: [t('chat.copyCode'), t('com.copyableText.copySuccess')]
          }}
        >
          {t('chat.copyCode')}
        </Typography.Text>
      </div>
      <pre>
        {highlighted === undefined ? (
          <code>{code}</code>
        ) : (
          // HTML 仅来自 highlight.js；原始代码由高亮器转义。
          <code
            className="hljs"
            dangerouslySetInnerHTML={{ __html: highlighted }}
          />
        )}
      </pre>
    </div>
  );
}

function Pre({ children }: ComponentProps) {
  // 代码块组件自己提供 pre，避免把复制控件放进 pre 或重复嵌套。
  return <>{children}</>;
}

// 保持组件和解析配置引用稳定，避免每个 SSE 片段触发重新挂载。
const components: XMarkdownProps['components'] = { code: Code, pre: Pre };
const config: XMarkdownProps['config'] = {
  gfm: true,
  breaks: true,
  extensions: Latex({ katexOptions: { trust: false, throwOnError: false } })
};
const streamingOptions: StreamingOption = {
  hasNextChunk: true,
  incremental: true,
  incompleteMarkdown: 'complete'
};
const completedOptions: StreamingOption = {
  ...streamingOptions,
  hasNextChunk: false
};
const disabledStyles: XMarkdownProps['disableDefaultStyles'] = [
  'pre',
  'code',
  'table',
  'th',
  'td'
];

export default memo(function ChatMarkdown({
  content,
  streaming
}: ChatMarkdownProps) {
  const markdownCss = useEmotionCss(({ token }) => ({
    '&.x-markdown': {
      color: token.colorText,
      fontSize: token.fontSize,
      lineHeight: 1.7,
      minWidth: 0,
      'h1, h2, h3, h4, h5, h6': {
        color: token.colorTextHeading,
        fontWeight: 600,
        marginBlock: `${token.marginLG}px ${token.marginSM}px`,
        lineHeight: 1.4
      },
      h1: { fontSize: token.fontSizeHeading2 },
      h2: { fontSize: token.fontSizeHeading3 },
      h3: { fontSize: token.fontSizeHeading4 },
      'h4, h5, h6': { fontSize: token.fontSizeHeading5 },
      '> :first-child': { marginTop: 0 },
      '> :last-child': { marginBottom: 0 },
      blockquote: {
        marginBlock: token.margin,
        paddingInline: token.padding,
        borderInlineStart: `3px solid ${token.colorBorder}`,
        color: token.colorTextSecondary
      },
      a: { color: token.colorLink },
      code: {
        fontFamily: token.fontFamilyCode,
        fontSize: '0.9em',
        padding: '0.15em 0.35em',
        borderRadius: token.borderRadiusSM,
        background: token.colorFillSecondary
      },
      '.chat-code-block': {
        marginBlock: token.margin,
        overflow: 'hidden',
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: token.borderRadius
      },
      '.chat-code-header': {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: token.marginSM,
        padding: `${token.paddingXS}px ${token.paddingSM}px`,
        background: token.colorFillTertiary,
        borderBottom: `1px solid ${token.colorBorderSecondary}`
      },
      pre: {
        margin: 0,
        padding: token.paddingSM,
        overflowX: 'auto',
        background: token.colorFillQuaternary,
        whiteSpace: 'pre',
        wordBreak: 'normal',
        overflowWrap: 'normal',
        code: {
          display: 'block',
          padding: 0,
          background: 'transparent',
          color: token.colorText,
          lineHeight: 1.6,
          whiteSpace: 'pre',
          wordBreak: 'normal',
          overflowWrap: 'normal'
        }
      },
      '.hljs-comment, .hljs-quote': {
        color: token.colorTextDescription,
        fontStyle: 'italic'
      },
      '.hljs-keyword, .hljs-selector-tag, .hljs-meta': {
        color: token.colorPrimary
      },
      '.hljs-string, .hljs-regexp, .hljs-addition': {
        color: token.colorSuccess
      },
      '.hljs-number, .hljs-literal, .hljs-attr': {
        color: token.colorWarning
      },
      '.hljs-title, .hljs-built_in, .hljs-type': {
        color: token.colorInfo
      },
      '.hljs-deletion, .hljs-name': { color: token.colorError },
      table: {
        display: 'block',
        maxWidth: '100%',
        overflowX: 'auto',
        marginBlock: token.margin,
        borderCollapse: 'collapse'
      },
      'th, td': {
        padding: `${token.paddingXS}px ${token.paddingSM}px`,
        border: `1px solid ${token.colorBorder}`
      },
      th: { background: token.colorFillSecondary },
      '.katex-display': {
        maxWidth: '100%',
        overflowX: 'auto',
        overflowY: 'hidden',
        paddingBlock: token.paddingXS
      },
      hr: {
        marginBlock: token.marginLG,
        border: 0,
        borderTop: `1px solid ${token.colorBorder}`
      }
    }
  }));

  return (
    <XMarkdown
      className={markdownCss}
      content={content}
      config={config}
      components={components}
      streaming={streaming ? streamingOptions : completedOptions}
      disableDefaultStyles={disabledStyles}
      escapeRawHtml
      openLinksInNewTab
    />
  );
});

import { ThemeContext } from '@/context/ThemeContext';
import Editor, { loader, type EditorProps } from '@monaco-editor/react';
import { Alert, Button, Spin } from 'antd';
import {
  Component,
  useContext,
  useEffect,
  useState,
  type ReactNode
} from 'react';
import { useTranslation } from 'react-i18next';

interface MonacoEditorProps {
  language: string;
  value: string;
  onChange?: (value: string | undefined) => void;
  options?: EditorProps['options'];
}

class EditorErrorBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const MonacoEditor = ({
  language,
  value,
  onChange,
  options
}: MonacoEditorProps) => {
  const { defaultTheme } = useContext(ThemeContext);
  const { t } = useTranslation();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading'
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => {
      if (active) {
        active = false;
        setStatus('error');
      }
    }, 20_000);

    // 先配置本地实例与 Worker，再挂载 React 编辑器，避免回退到 CDN。
    void import('./monaco')
      .then(() => loader.init())
      .then(() => {
        if (active) setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('error');
      })
      .finally(() => window.clearTimeout(timeout));

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [attempt]);

  const loading = (
    <div className="code-editor-feedback" role="status">
      <Spin />
      <span>{t('preview.editor.loading')}</span>
    </div>
  );

  if (status === 'error') {
    return (
      <div className="code-editor-feedback">
        <Alert
          type="error"
          showIcon
          title={t('preview.editor.loadFailed')}
          description={t('preview.editor.loadError')}
          action={
            <Button
              onClick={() => {
                setStatus('loading');
                setAttempt(current => current + 1);
              }}
            >
              {t('common.retry')}
            </Button>
          }
        />
      </div>
    );
  }

  if (status === 'loading') return loading;

  return (
    <EditorErrorBoundary key={attempt} onError={() => setStatus('error')}>
      <Editor
        theme={defaultTheme.mode === 'light' ? 'vs' : 'vs-dark'}
        height="100%"
        language={language}
        value={value}
        onChange={onChange}
        loading={loading}
        options={{
          lineNumbers: 'on',
          tabSize: 2,
          ...options,
          automaticLayout: true
        }}
        onValidate={markers => {
          markers.forEach(marker => {
            console.error(`${language} 错误:`, marker.message);
          });
        }}
      />
    </EditorErrorBoundary>
  );
};

export default MonacoEditor;

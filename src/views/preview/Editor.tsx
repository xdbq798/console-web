import MonacoEditor from '@/components/MonacoEditor';
import editorData from '@/mock/editorData.json';
import { FullscreenExitOutlined, FullscreenOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Select, Space, theme } from 'antd';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import './Editor.css';

type LanguageKey = keyof typeof editorData;

const languageLabels: Record<LanguageKey, string> = {
  html: 'HTML',
  css: 'CSS',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  json: 'JSON'
};
const languageOptions = (Object.keys(editorData) as LanguageKey[]).map(
  value => ({
    value,
    label: languageLabels[value]
  })
);

const EditorPage = () => {
  const { t } = useTranslation();
  const { token } = theme.useToken();
  const pageRef = useRef<HTMLDivElement>(null);
  const [language, setLanguage] = useState<LanguageKey>('html');
  const [value, setValue] = useState(editorData.html);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);

  useEffect(() => {
    const syncFullscreen = () => {
      setIsFullscreen(document.fullscreenElement === pageRef.current);
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () =>
      document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    const page = pageRef.current;
    if (!page) return;
    setFullscreenError(false);
    try {
      if (document.fullscreenElement === page) {
        await document.exitFullscreen();
      } else {
        await page.requestFullscreen();
      }
    } catch {
      setFullscreenError(true);
    }
  };

  return (
    <div
      ref={pageRef}
      className="editor-page"
      style={{ '--editor-background': token.colorBgContainer } as CSSProperties}
    >
      <Card
        className="editor-page-card"
        title={t('preview.editor.title')}
        extra={
          <Space wrap>
            <Select<LanguageKey>
              aria-label={t('preview.editor.language')}
              value={language}
              onChange={lang => {
                setLanguage(lang);
                setValue(editorData[lang]);
              }}
              options={languageOptions}
              style={{ width: 150 }}
              // 全屏时，下拉选项必须在全屏元素内渲染。
              getPopupContainer={trigger => trigger.parentElement!}
            />
            <Button
              icon={
                isFullscreen ? (
                  <FullscreenExitOutlined />
                ) : (
                  <FullscreenOutlined />
                )
              }
              onClick={() => void toggleFullscreen()}
            >
              {t(
                isFullscreen
                  ? 'preview.editor.exitFullscreen'
                  : 'preview.editor.fullscreen'
              )}
            </Button>
          </Space>
        }
      >
        {fullscreenError && (
          <Alert
            type="error"
            showIcon
            title={t('preview.editor.fullscreenError')}
            closable
            onClose={() => setFullscreenError(false)}
          />
        )}
        <div className="code-editor-host">
          <MonacoEditor language={language} value={value} />
        </div>
      </Card>
    </div>
  );
};

export default EditorPage;

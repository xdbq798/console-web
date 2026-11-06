import {
  ClearOutlined,
  DownloadOutlined,
  FileSearchOutlined,
  InboxOutlined,
  ReloadOutlined
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Empty,
  Input,
  message,
  Space,
  Spin,
  Typography,
  Upload
} from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MAX_OFFICE_FILE_SIZE,
  OfficeFileError,
  officeSourceFromUrl,
  readOfficeFile,
  type OfficeRenderer,
  type OfficeSource
} from './file';
import './index.css';

interface OfficePreviewProps {
  kind: 'ppt' | 'word' | 'excel';
  extensions: string[];
  example: string;
  renderer: OfficeRenderer;
  fitWidth?: number;
}

const OfficePreview = ({
  kind,
  extensions,
  example,
  renderer,
  fitWidth
}: OfficePreviewProps) => {
  const { t } = useTranslation();
  const [messageApi, messageContext] = message.useMessage();
  const [source, setSource] = useState<OfficeSource | null>(() => ({
    name: example,
    url: `${import.meta.env.BASE_URL}preview-examples/${example}`
  }));
  const [status, setStatus] = useState<'loading' | 'ready' | 'error' | 'empty'>(
    'loading'
  );
  const [error, setError] = useState('renderError');
  const [url, setUrl] = useState('');
  const hostRef = useRef<HTMLDivElement>(null);
  const dataRef = useRef<ArrayBuffer | null>(null);
  const renderingRef = useRef<Promise<void>>(Promise.resolve());

  const openSource = (next: OfficeSource | null) => {
    dataRef.current = null;
    setStatus(next ? 'loading' : 'empty');
    setSource(next);
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !source) return;

    const controller = new AbortController();
    const mount = document.createElement('div');
    mount.className = `office-preview-document office-preview-document-${kind}`;
    host.replaceChildren(mount);
    let dispose: (() => void) | undefined;
    let cancelled = false;

    const fit = () => {
      if (fitWidth) {
        mount.style.width = `${fitWidth}px`;
        mount.style.zoom = String(Math.min(1, host.clientWidth / fitWidth));
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(host);

    void (async () => {
      try {
        const data = await readOfficeFile(source, controller.signal);
        if (cancelled) return;
        // 部分预览库共享内部状态，等待上一轮解析和清理完成再启动。
        await renderingRef.current;
        if (cancelled) return;
        const rendering = renderer(data, mount, controller.signal).then(
          release => {
            if (cancelled) {
              release();
              return;
            }
            dispose = release;
            dataRef.current = data;
            setStatus('ready');
          }
        );
        renderingRef.current = rendering.catch(() => undefined);
        await rendering;
      } catch (reason) {
        if (cancelled) return;
        mount.replaceChildren();
        setError(
          reason instanceof OfficeFileError ? reason.message : 'renderError'
        );
        setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
      observer.disconnect();
      // 第三方渲染器写入独立节点；迟到的结果不会覆盖新文件。
      mount.remove();
      dispose?.();
    };
  }, [source, renderer, fitWidth, kind]);

  const formats = extensions.map(extension => `.${extension}`).join(' / ');

  const download = () => {
    if (!source || !dataRef.current) return;
    const href = URL.createObjectURL(new Blob([dataRef.current]));
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = source.name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(href), 0);
  };

  return (
    <Card title={t(`preview.${kind}.title`)} className="office-preview">
      {messageContext}
      <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
        <Alert type="info" showIcon title={t(`preview.${kind}.description`)} />
        <Upload.Dragger
          accept={extensions.map(extension => `.${extension}`).join(',')}
          multiple={false}
          showUploadList={false}
          beforeUpload={file => {
            const extension = file.name.split('.').pop()?.toLowerCase();
            if (!extension || !extensions.includes(extension)) {
              void messageApi.error(t('preview.invalidFormat', { formats }));
              return Upload.LIST_IGNORE;
            }
            if (file.size > MAX_OFFICE_FILE_SIZE) {
              void messageApi.error(t('preview.tooLarge'));
              return Upload.LIST_IGNORE;
            }
            openSource({ name: file.name, file });
            return false;
          }}
        >
          <p className="ant-upload-drag-icon">
            <InboxOutlined />
          </p>
          <p className="ant-upload-text">{t('preview.upload')}</p>
          <p className="ant-upload-hint">
            {t('preview.uploadHint', { formats })}
          </p>
        </Upload.Dragger>
        <Input.Search
          value={url}
          onChange={event => setUrl(event.target.value)}
          placeholder={t('preview.urlPlaceholder')}
          aria-label={t('preview.urlPlaceholder')}
          enterButton={t('preview.openLink')}
          allowClear
          onSearch={value => {
            if (!value.trim()) {
              void messageApi.error(t('preview.invalidUrl'));
              return;
            }
            try {
              openSource(officeSourceFromUrl(value));
            } catch {
              void messageApi.error(t('preview.invalidUrl'));
            }
          }}
        />
        <div className="office-preview-toolbar">
          <Typography.Text type="secondary" ellipsis title={source?.name}>
            {source?.name || t('preview.noFile')}
          </Typography.Text>
          <Space wrap>
            <Button
              icon={<FileSearchOutlined />}
              onClick={() =>
                openSource({
                  name: example,
                  url: `${import.meta.env.BASE_URL}preview-examples/${example}`
                })
              }
            >
              {t('preview.example')}
            </Button>
            <Button
              icon={<DownloadOutlined />}
              disabled={status !== 'ready'}
              onClick={download}
            >
              {t('preview.download')}
            </Button>
            <Button
              icon={<ClearOutlined />}
              disabled={!source}
              onClick={() => openSource(null)}
            >
              {t('preview.clear')}
            </Button>
          </Space>
        </div>
        <Spin spinning={status === 'loading'} tip={t('preview.loading')}>
          <div
            className="office-preview-stage"
            data-status={status}
            aria-busy={status === 'loading'}
          >
            <div
              ref={hostRef}
              className="office-preview-host"
              style={{ visibility: status === 'ready' ? 'visible' : 'hidden' }}
            />
            {status === 'empty' && (
              <div className="office-preview-state">
                <Empty description={t('preview.empty')} />
              </div>
            )}
            {status === 'error' && (
              <div className="office-preview-state" role="alert">
                <Space orientation="vertical" align="center" size="middle">
                  <Typography.Text type="danger">
                    {t('preview.loadFailed')}
                  </Typography.Text>
                  <Typography.Text type="secondary">
                    {t(`preview.${error}`)}
                  </Typography.Text>
                  <Button
                    icon={<ReloadOutlined />}
                    onClick={() => source && openSource({ ...source })}
                  >
                    {t('preview.retry')}
                  </Button>
                </Space>
              </div>
            )}
          </div>
        </Spin>
      </Space>
    </Card>
  );
};

export default OfficePreview;

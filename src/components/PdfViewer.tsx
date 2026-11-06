import {
  LeftOutlined,
  ReloadOutlined,
  RightOutlined,
  ZoomInOutlined,
  ZoomOutOutlined
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Flex,
  InputNumber,
  Space,
  Spin,
  Typography
} from 'antd';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Document, Page, pdfjs, type DocumentProps } from 'react-pdf';
import LoadingSpinner from './LoadingSpinner';
import './PdfViewer.css';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfViewerProps {
  file: DocumentProps['file'];
}

interface PdfDocumentProps extends PdfViewerProps {
  onRetry: () => void;
}

function PdfDocument({ file, onRetry }: PdfDocumentProps) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading'
  );
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageInput, setPageInput] = useState<number | null>(1);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);
  const [pageAttempt, setPageAttempt] = useState(0);
  const [pageRender, setPageRender] = useState<{
    key: string;
    status: 'loading' | 'ready' | 'error';
  }>({ key: '', status: 'loading' });
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  const pageWidth = Math.max(1, Math.floor(width * zoom));
  const pageKey = `${pageNumber}:${pageWidth}:${pageAttempt}`;
  if (pageRender.key !== pageKey) {
    setPageRender({ key: pageKey, status: 'loading' });
  }
  const pageFailed = pageRender.status === 'error';
  const busy =
    Boolean(file) &&
    (status === 'loading' ||
      (status === 'ready' && !pageFailed && pageRender.status !== 'ready'));
  const canNavigate = status === 'ready' && !busy && !pageFailed;

  const finishPage = (result: 'ready' | 'error') => {
    setPageRender(current =>
      current.key === pageKey ? { ...current, status: result } : current
    );
  };

  const goToPage = (value: number | null) => {
    if (!canNavigate) return;
    const next = Math.min(
      Math.max(Math.trunc(value ?? pageNumber), 1),
      numPages
    );
    setPageNumber(next);
    setPageInput(next);
  };

  const documentError = () => {
    setStatus('error');
    setNumPages(0);
  };

  const errorMessage = (description: string, retry: () => void) => (
    <Alert
      type="error"
      showIcon
      title={t('preview.loadFailed')}
      description={description}
      action={
        <Button icon={<ReloadOutlined />} onClick={retry}>
          {t('preview.retry')}
        </Button>
      }
    />
  );

  return (
    <div className="pdf-preview">
      <Flex justify="center" wrap gap="middle" className="pdf-preview-controls">
        <Space size="small" wrap>
          <Button
            onClick={() => goToPage(pageNumber - 1)}
            disabled={!canNavigate || pageNumber <= 1}
            icon={<LeftOutlined />}
            aria-label={t('preview.pdf.previousPage')}
            title={t('preview.pdf.previousPage')}
          />
          <InputNumber
            aria-label={t('preview.pdf.pageNumber')}
            min={1}
            max={numPages || 1}
            precision={0}
            controls={false}
            value={pageInput}
            disabled={!canNavigate}
            onChange={setPageInput}
            onInput={value =>
              setPageInput(
                value.trim() && Number.isFinite(Number(value))
                  ? Number(value)
                  : null
              )
            }
            onPressEnter={() => goToPage(pageInput)}
            style={{ width: 72 }}
          />
          <Typography.Text>
            {t('preview.pdf.pageCount', { total: numPages || '--' })}
          </Typography.Text>
          <Button disabled={!canNavigate} onClick={() => goToPage(pageInput)}>
            {t('preview.pdf.goToPage')}
          </Button>
          <Button
            onClick={() => goToPage(pageNumber + 1)}
            disabled={!canNavigate || pageNumber >= numPages}
            icon={<RightOutlined />}
            aria-label={t('preview.pdf.nextPage')}
            title={t('preview.pdf.nextPage')}
          />
        </Space>
        <Space size="small">
          <Button
            icon={<ZoomOutOutlined />}
            disabled={!canNavigate || zoom <= 0.5}
            onClick={() => setZoom(value => Math.max(0.5, value - 0.25))}
            aria-label={t('preview.pdf.zoomOut')}
            title={t('preview.pdf.zoomOut')}
          />
          <Typography.Text>{Math.round(zoom * 100)}%</Typography.Text>
          <Button
            icon={<ZoomInOutlined />}
            disabled={!canNavigate || zoom >= 2}
            onClick={() => setZoom(value => Math.min(2, value + 0.25))}
            aria-label={t('preview.pdf.zoomIn')}
            title={t('preview.pdf.zoomIn')}
          />
          <Button disabled={!canNavigate} onClick={() => setZoom(1)}>
            {t('preview.pdf.fitWidth')}
          </Button>
        </Space>
      </Flex>
      <div className="pdf-preview-viewport" ref={viewportRef} aria-busy={busy}>
        <Spin
          spinning={status === 'ready' && busy}
          tip={t('preview.pdf.pageLoading')}
        >
          <Document
            file={file}
            onLoadSuccess={({ numPages: total }) => {
              if (total < 1) {
                documentError();
                return;
              }
              setNumPages(total);
              setStatus('ready');
            }}
            onLoadError={documentError}
            onSourceError={documentError}
            loading={<LoadingSpinner text={t('preview.pdf.loading')} />}
            error={errorMessage(t('preview.pdf.documentError'), onRetry)}
            noData={<Typography.Text>{t('preview.noFile')}</Typography.Text>}
            className="pdf-preview-document"
          >
            {status === 'ready' &&
              width > 0 &&
              (pageFailed ? (
                errorMessage(t('preview.pdf.pageError'), () =>
                  setPageAttempt(value => value + 1)
                )
              ) : (
                <Page
                  key={pageKey}
                  pageNumber={pageNumber}
                  width={pageWidth}
                  className="pdf-preview-page"
                  renderTextLayer={false}
                  renderAnnotationLayer={false}
                  loading={null}
                  onRenderSuccess={() => finishPage('ready')}
                  onLoadError={() => finishPage('error')}
                  onRenderError={() => finishPage('error')}
                />
              ))}
          </Document>
        </Spin>
      </div>
    </div>
  );
}

export default function PdfViewer({ file }: PdfViewerProps) {
  const [session, setSession] = useState({ file, key: 0 });

  // 在提交新文件之前重建预览，旧文档的状态和异步回调留在旧组件中。
  if (session.file !== file) {
    setSession({ file, key: session.key + 1 });
  }

  return (
    <PdfDocument
      key={session.key}
      file={file}
      onRetry={() =>
        setSession(current => ({ ...current, key: current.key + 1 }))
      }
    />
  );
}

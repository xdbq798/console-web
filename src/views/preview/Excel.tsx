import OfficePreview from '@/components/OfficePreview';
import type { OfficeRenderer } from '@/components/OfficePreview/file';
import i18n from '@/i18n';

// 第三方表格库包含全局监听和异步回调，独立文档可随文件切换完整释放。
const renderExcel: OfficeRenderer = (data, container, signal) =>
  new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.title = 'Excel';
    frame.className = 'office-preview-excel-frame';
    frame.src = `${import.meta.env.BASE_URL}excel-preview.html`;
    const timeout = window.setTimeout(
      () => fail(new Error('Frame load failed')),
      30000
    );

    const cleanup = () => {
      window.clearTimeout(timeout);
      window.removeEventListener('message', onMessage);
      signal.removeEventListener('abort', onAbort);
      frame.onload = null;
      frame.onerror = null;
    };
    const fail = (error: Error) => {
      cleanup();
      frame.remove();
      reject(error);
    };
    const onAbort = () => fail(new DOMException('Aborted', 'AbortError'));
    const onMessage = (event: MessageEvent) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== frame.contentWindow
      )
        return;
      if (event.data?.type === 'console-excel-ready') {
        cleanup();
        resolve(() => frame.remove());
      } else if (event.data?.type === 'console-excel-error') {
        fail(new Error('Excel render failed'));
      }
    };
    window.addEventListener('message', onMessage);
    signal.addEventListener('abort', onAbort, { once: true });
    frame.onerror = () => fail(new Error('Frame load failed'));
    frame.onload = () =>
      frame.contentWindow?.postMessage(
        {
          type: 'console-excel-preview',
          data,
          labels: {
            cellValue: i18n.t('preview.excel.cellValue'),
            selectCell: i18n.t('preview.excel.selectCell'),
            unsupportedChart: i18n.t('preview.excel.unsupportedChart')
          }
        },
        window.location.origin
      );
    container.appendChild(frame);
    if (signal.aborted) onAbort();
  });

const ExcelPage = () => (
  <OfficePreview
    kind="excel"
    extensions={['xlsx', 'xls']}
    example="example.xlsx"
    renderer={renderExcel}
  />
);

export default ExcelPage;

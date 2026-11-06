import { renderWorkbook } from './excel-workbook';

window.addEventListener('message', async event => {
  if (
    event.origin !== window.location.origin ||
    event.source !== window.parent ||
    event.data?.type !== 'console-excel-preview' ||
    !(event.data.data instanceof ArrayBuffer)
  )
    return;

  const container = document.getElementById('excel-root');
  if (!container) return;
  try {
    const data = event.data.data as ArrayBuffer;
    // XLS 的 OLE 文件头支持无后缀和带签名参数的下载地址。
    const signature = new Uint8Array(data, 0, Math.min(8, data.byteLength));
    const xls = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every(
      (byte, index) => signature[index] === byte
    );
    if (xls) {
      const { default: excelPreview } = await import('@js-preview/excel');
      await import('@js-preview/excel/lib/index.css');
      const options = {
        minColLength: 20,
        minRowLength: 50,
        showContextmenu: false,
        xls: true
      };
      const viewer = excelPreview.init(container, options);
      await viewer.preview(data);
    } else {
      await renderWorkbook(data, container, event.data.labels);
    }
    window.parent.postMessage(
      { type: 'console-excel-ready' },
      window.location.origin
    );
  } catch {
    window.parent.postMessage(
      { type: 'console-excel-error' },
      window.location.origin
    );
  }
});

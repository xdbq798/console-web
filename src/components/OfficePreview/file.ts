export const MAX_OFFICE_FILE_SIZE = 50 * 1024 * 1024;

export type OfficeSource =
  | { name: string; file: File; url?: never }
  | { name: string; url: string; file?: never };

export type OfficeRenderer = (
  data: ArrayBuffer,
  container: HTMLElement,
  signal: AbortSignal
) => Promise<() => void>;

export class OfficeFileError extends Error {
  constructor(code: 'tooLarge' | 'emptyFile' | 'networkError') {
    super(code);
    this.name = 'OfficeFileError';
  }
}

export async function readOfficeFile(
  source: OfficeSource,
  signal: AbortSignal
): Promise<ArrayBuffer> {
  let data: ArrayBuffer;
  if (source.file) {
    if (source.file.size > MAX_OFFICE_FILE_SIZE)
      throw new OfficeFileError('tooLarge');
    data = await source.file.arrayBuffer();
  } else {
    const response = await fetch(source.url, { signal });
    if (!response.ok) throw new OfficeFileError('networkError');
    if (Number(response.headers.get('content-length')) > MAX_OFFICE_FILE_SIZE)
      throw new OfficeFileError('tooLarge');
    // 部分链接返回登录页或 SPA 的 HTML，需要作为加载错误处理。
    if (response.headers.get('content-type')?.includes('text/html'))
      throw new OfficeFileError('networkError');
    data = await response.arrayBuffer();
  }
  if (data.byteLength > MAX_OFFICE_FILE_SIZE)
    throw new OfficeFileError('tooLarge');
  if (!data.byteLength) throw new OfficeFileError('emptyFile');
  return data;
}

export function officeSourceFromUrl(value: string): OfficeSource {
  const url = new URL(value.trim(), window.location.href);
  if (!['http:', 'https:'].includes(url.protocol))
    throw new Error('invalidUrl');
  const filename = url.pathname.split('/').pop() || url.hostname;
  let name = filename;
  try {
    name = decodeURIComponent(filename);
  } catch {
    // 非标准百分号编码的文件名仍然可以加载。
  }
  return { name, url: url.href };
}

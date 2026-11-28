import SparkMD5 from 'spark-md5';
import { API_VERSION } from '@/api/constant';
import { API_PREFIX } from '@/config';
import { ensureSession, forceRefreshToken, HttpError } from './http';
import { getToken } from './storage';

/**
 * 断点续传 + 秒传上传工具。
 *
 * 协议（/api/v1/upload/*，均需 Bearer 鉴权）：
 *  1. POST /init        {file_hash,...}        命中秒传回 {hit:true,...}，否则回 {uploaded:[...]}
 *  2. POST /chunk       multipart 分片          失败可重试（指数退避）
 *  3. POST /merge       {file_hash}            合并 + 整体哈希校验 + 秒传登记
 *  4. GET  /download/{file_hash}                下载
 *
 * 续传：fileHash 等会话信息缓存到 localStorage；刷新页面后用缓存指纹直接 init，
 * 服务端返回已传分片列表，跳过已传分片继续上传。
 * 秒传：init 命中即成功收尾（不发分片、不调 merge），hit 是成功信号而非异常信号。
 */

const DEFAULT_CHUNK_SIZE = 5 * 1024 * 1024; // 5MB
const DEFAULT_HASH_CHUNK_SIZE = 2 * 1024 * 1024; // 2MB
const DEFAULT_CONCURRENCY = 3;
const DEFAULT_MAX_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 1000;

export type UploadStatus =
  | 'idle'
  | 'hashing'
  | 'uploading'
  | 'paused'
  | 'merging'
  | 'success'
  | 'error';

/** 单个分片状态：pending 未传 / uploading 传输中 / done 已落盘 */
export type ChunkState = 'pending' | 'uploading' | 'done';

export interface UploadSuccess {
  /** 是否秒传命中（服务端已有相同内容文件，本次零分片请求） */
  instant: boolean;
  /** 服务端落盘路径（相对 UPLOAD_DIR） */
  filePath: string;
  downloadUrl: string;
  fileName?: string;
  size?: number;
  /** 整体 MD5（与 fileHash 一致） */
  hash?: string;
  /** merge 时是否复用了同名同内容的已有文件 */
  deduplicated?: boolean;
}

export interface UploaderCallbacks {
  onHashProgress?: (info: { hashed: number; total: number }) => void;
  onProgress?: (info: {
    uploaded: number;
    total: number;
    loaded: number;
  }) => void;
  /** 分片状态变化（含传输中），用于渲染热力图 */
  onChunkUpdate?: (states: ChunkState[]) => void;
  onStatusChange?: (status: UploadStatus) => void;
  onSuccess?: (result: UploadSuccess) => void;
  onError?: (error: Error) => void;
}

export interface ResumableUploaderOptions {
  file: File;
  chunkSize?: number;
  concurrency?: number;
  maxRetries?: number;
  hashChunkSize?: number;
  callbacks?: UploaderCallbacks;
}

// ---------------------------------------------------------------------------
// 服务端响应（snake_case，与后端 schema/upload.py 对应）
// ---------------------------------------------------------------------------

interface InitHitResponse {
  ok: true;
  hit: true;
  instant: true;
  file_path: string;
  file_name: string;
  download_url: string;
}

interface InitSessionResponse {
  ok: true;
  hit: false;
  uploaded: number[];
}

type InitResponse = InitHitResponse | InitSessionResponse;

interface CheckResponse {
  ok: true;
  uploaded: number[];
}

interface MergeResponse {
  ok: true;
  merged: true;
  path: string;
  size: number;
  hash: string;
  deduplicated: boolean;
  download_url: string;
}

// ---------------------------------------------------------------------------
// MD5（spark-md5 增量）
// ---------------------------------------------------------------------------

/** 单次 ArrayBuffer → hex MD5 */
function md5ArrayBuffer(buffer: ArrayBuffer): string {
  const hasher = new SparkMD5.ArrayBuffer();
  try {
    hasher.append(buffer);
    return hasher.end();
  } finally {
    hasher.destroy();
  }
}

/** 增量 MD5：逐段喂入，永不整体读入内存；每段结束触发进度回调并让出主线程 */
async function md5FileIncremental(
  file: File | Blob,
  hashChunkSize: number,
  onHashProgress?: (info: { hashed: number; total: number }) => void
): Promise<string> {
  const hasher = new SparkMD5.ArrayBuffer();
  try {
    let cursor = 0;
    while (cursor < file.size) {
      const end = Math.min(cursor + hashChunkSize, file.size);
      hasher.append(await file.slice(cursor, end).arrayBuffer());
      cursor = end;
      onHashProgress?.({ hashed: cursor, total: file.size });
      // 让出主线程，避免大文件哈希期间 UI 卡死
      await new Promise<void>(resolve => setTimeout(resolve, 0));
    }
    return hasher.end();
  } finally {
    hasher.destroy();
  }
}

// ---------------------------------------------------------------------------
// 鉴权请求（不复用 http.ts：其对 body 强制 JSON.stringify，不适配二进制/multipart）
// ---------------------------------------------------------------------------

async function authedJson<T>(
  path: string,
  init: RequestInit,
  signal?: AbortSignal,
  retried = false
): Promise<T> {
  await ensureSession();
  const token = getToken();
  const response = await fetch(`${API_PREFIX}${API_VERSION}/upload${path}`, {
    ...init,
    signal,
    credentials: 'same-origin',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers
    }
  });
  // token 中途过期：强制刷新后重试一次
  if (response.status === 401 && !retried) {
    await forceRefreshToken();
    return authedJson<T>(path, init, signal, true);
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const detail = (data as { detail?: unknown }).detail;
    throw new HttpError(
      response.status,
      typeof detail === 'string' ? detail : `HTTP ${response.status}`,
      typeof detail === 'object' && detail !== null
        ? (detail as Record<string, unknown>)
        : undefined
    );
  }
  return response.json() as Promise<T>;
}

// ---------------------------------------------------------------------------
// localStorage 续传缓存
// ---------------------------------------------------------------------------

const CACHE_KEY = 'resumable_upload_sessions';

interface UploadCacheEntry {
  fileHash: string;
  fileName: string;
  fileSize: number;
  lastModified: number;
  chunkSize: number;
  chunkCount: number;
  savedAt: number;
}

function readCache(): UploadCacheEntry[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as UploadCacheEntry[]) : [];
  } catch {
    return [];
  }
}

function writeCache(entries: UploadCacheEntry[]): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(entries));
  } catch {
    // 存储不可用时静默降级：只失去"免重算指纹"的优化
  }
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

// ---------------------------------------------------------------------------
// ResumableUploader
// ---------------------------------------------------------------------------

export class ResumableUploader {
  private readonly file: File;
  private chunkSize: number;
  private readonly concurrency: number;
  private readonly maxRetries: number;
  private readonly hashChunkSize: number;
  private readonly callbacks: UploaderCallbacks;

  private fileHash = '';
  private chunkCount = 0;
  private uploadedSet = new Set<number>();
  private inflightSet = new Set<number>();
  private chunkStates: ChunkState[] = [];
  private controller = new AbortController();
  private paused = false;
  private cancelled = false;
  private running = false;
  private status: UploadStatus = 'idle';

  constructor(options: ResumableUploaderOptions) {
    this.file = options.file;
    this.chunkSize = options.chunkSize ?? DEFAULT_CHUNK_SIZE;
    this.concurrency = options.concurrency ?? DEFAULT_CONCURRENCY;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.hashChunkSize = options.hashChunkSize ?? DEFAULT_HASH_CHUNK_SIZE;
    this.callbacks = options.callbacks ?? {};
  }

  getStatus(): UploadStatus {
    return this.status;
  }

  private setStatus(status: UploadStatus): void {
    this.status = status;
    this.callbacks.onStatusChange?.(status);
  }

  /** 进度按已成功落盘的分片数算（阶梯式）；loaded 被 fileSize 截断防溢出 */
  private emitProgress(): void {
    const loaded = Math.min(
      this.uploadedSet.size * this.chunkSize,
      this.file.size
    );
    this.callbacks.onProgress?.({
      uploaded: this.uploadedSet.size,
      total: this.chunkCount,
      loaded
    });
  }

  /** 重建分片状态数组并通知（done = 已落盘，uploading = 传输中，其余 pending） */
  private emitChunkStates(): void {
    this.chunkStates = Array.from({ length: this.chunkCount }, (_, index) =>
      this.uploadedSet.has(index)
        ? 'done'
        : this.inflightSet.has(index)
          ? 'uploading'
          : 'pending'
    );
    this.callbacks.onChunkUpdate?.(this.chunkStates);
  }

  /** 开始新上传：计算指纹（命中缓存则免重算）→ init → 分片 → merge */
  async start(): Promise<UploadSuccess | undefined> {
    if (this.running) throw new Error('上传已在进行中');
    return this.execute(true);
  }

  /** 暂停后恢复：跳过指纹计算，直接从断点继续 */
  async resume(): Promise<UploadSuccess | undefined> {
    if (this.running) return undefined;
    if (this.status !== 'paused' || !this.fileHash) return undefined;
    return this.execute(false);
  }

  /** 暂停：中止进行中的请求；未传分片保留，resume 可继续 */
  pause(): void {
    if (this.status !== 'uploading' && this.status !== 'merging') return;
    this.paused = true;
    this.setStatus('paused');
    this.controller.abort();
  }

  /** 取消：中止并清掉续传缓存（服务端已传分片保留，下次上传走服务端断点） */
  cancel(): void {
    this.cancelled = true;
    this.paused = false;
    this.controller.abort();
    this.clearCache();
    if (!this.running) this.setStatus('idle');
  }

  private async execute(
    withHashing: boolean
  ): Promise<UploadSuccess | undefined> {
    this.running = true;
    this.paused = false;
    this.cancelled = false;
    this.controller = new AbortController();
    try {
      if (withHashing) {
        this.setStatus('hashing');
        await this.resolveFileHash();
        const init = await this.initOnServer();
        // 秒传命中即成功：进度打满、清缓存、收尾，不发任何分片
        if (init.hit) return this.finishInstant(init);
        this.uploadedSet = new Set(init.uploaded);
        this.saveCache();
        this.emitProgress();
      }
      this.setStatus('uploading');
      this.emitChunkStates();
      await this.uploadMissingChunks();
      if (this.paused) return undefined;
      if (this.cancelled) {
        this.setStatus('idle');
        return undefined;
      }
      this.setStatus('merging');
      const result = await this.mergeOnServer();
      this.clearCache();
      this.setStatus('success');
      this.callbacks.onSuccess?.(result);
      return result;
    } catch (error) {
      if (this.paused || this.cancelled) return undefined;
      this.setStatus('error');
      const err = error instanceof Error ? error : new Error(String(error));
      this.callbacks.onError?.(err);
      throw err;
    } finally {
      this.running = false;
    }
  }

  /** 计算文件指纹；命中 localStorage 缓存则复用并沿用原切片参数 */
  private async resolveFileHash(): Promise<void> {
    const cached = readCache().find(
      entry =>
        entry.fileSize === this.file.size &&
        entry.fileName === this.file.name &&
        entry.lastModified === this.file.lastModified
    );
    if (cached) {
      this.fileHash = cached.fileHash;
      this.chunkSize = cached.chunkSize;
      this.chunkCount = cached.chunkCount;
      this.callbacks.onHashProgress?.({
        hashed: this.file.size,
        total: this.file.size
      });
      return;
    }
    this.fileHash = await md5FileIncremental(
      this.file,
      this.hashChunkSize,
      this.callbacks.onHashProgress
    );
    this.chunkCount = Math.ceil(this.file.size / this.chunkSize);
  }

  private async initOnServer(): Promise<InitResponse> {
    return authedJson<InitResponse>('/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        file_hash: this.fileHash,
        file_name: this.file.name,
        file_size: this.file.size,
        chunk_size: this.chunkSize,
        chunk_count: this.chunkCount,
        total_hash: this.fileHash
      })
    });
  }

  private finishInstant(init: InitHitResponse): UploadSuccess {
    // 进度打满：分片多时不逐片回调，避免刷爆 UI
    this.chunkCount = Math.max(this.chunkCount, 1);
    this.uploadedSet = new Set(
      Array.from({ length: this.chunkCount }, (_, index) => index)
    );
    this.emitProgress();
    this.emitChunkStates();
    this.clearCache();
    this.setStatus('success');
    const result: UploadSuccess = {
      instant: true,
      filePath: init.file_path,
      downloadUrl: init.download_url,
      fileName: init.file_name,
      hash: this.fileHash
    };
    this.callbacks.onSuccess?.(result);
    return result;
  }

  /** 并发 worker 消费缺失分片队列 */
  private async uploadMissingChunks(): Promise<void> {
    const queue: number[] = [];
    for (let index = 0; index < this.chunkCount; index++) {
      if (!this.uploadedSet.has(index)) queue.push(index);
    }
    const workerCount = Math.min(this.concurrency, queue.length);
    const workers = Array.from({ length: workerCount }, () =>
      this.workerLoop(queue)
    );
    await Promise.all(workers);
  }

  private async workerLoop(queue: number[]): Promise<void> {
    while (queue.length > 0) {
      if (this.paused || this.cancelled) return;
      const index = queue.shift()!;
      try {
        await this.uploadChunkWithRetry(index);
      } catch (error) {
        if (this.paused || this.cancelled || isAbortError(error)) return;
        throw error;
      }
    }
  }

  private async uploadChunkWithRetry(index: number): Promise<void> {
    for (let attempt = 0; ; attempt++) {
      try {
        await this.uploadChunk(index);
        return;
      } catch (error) {
        // 暂停/取消不重试；其余错误指数退避后重试
        if (this.paused || this.cancelled || isAbortError(error)) throw error;
        if (attempt >= this.maxRetries) throw error;
        await new Promise(resolve =>
          setTimeout(resolve, RETRY_BASE_DELAY_MS * 2 ** attempt)
        );
      }
    }
  }

  private async uploadChunk(index: number): Promise<void> {
    const start = index * this.chunkSize;
    const end = Math.min(start + this.chunkSize, this.file.size);
    const blob = this.file.slice(start, end, this.file.type);
    const chunkHash = md5ArrayBuffer(await blob.arrayBuffer());

    const form = new FormData();
    form.append('file_hash', this.fileHash);
    form.append('index', String(index));
    form.append('chunk_hash', chunkHash);
    form.append('file', blob, `chunk_${index}`);

    this.inflightSet.add(index);
    this.emitChunkStates();
    try {
      await authedJson<{ ok: true; index: number; received: number }>(
        '/chunk',
        {
          method: 'POST',
          body: form
        }
      );
      this.uploadedSet.add(index);
      this.emitProgress();
    } finally {
      this.inflightSet.delete(index);
      this.emitChunkStates();
    }
  }

  private async mergeOnServer(): Promise<UploadSuccess> {
    const data = await authedJson<MergeResponse>('/merge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file_hash: this.fileHash })
    });
    return {
      instant: false,
      filePath: data.path,
      downloadUrl: data.download_url,
      size: data.size,
      hash: data.hash,
      deduplicated: data.deduplicated
    };
  }

  private saveCache(): void {
    const entries = readCache().filter(
      entry =>
        !(
          entry.fileName === this.file.name &&
          entry.fileSize === this.file.size &&
          entry.lastModified === this.file.lastModified
        )
    );
    entries.push({
      fileHash: this.fileHash,
      fileName: this.file.name,
      fileSize: this.file.size,
      lastModified: this.file.lastModified,
      chunkSize: this.chunkSize,
      chunkCount: this.chunkCount,
      savedAt: Date.now()
    });
    writeCache(entries);
  }

  private clearCache(): void {
    writeCache(
      readCache().filter(
        entry =>
          !(
            entry.fileName === this.file.name &&
            entry.fileSize === this.file.size &&
            entry.lastModified === this.file.lastModified
          )
      )
    );
  }
}

/** 校验文件是否上传完成（用于页面加载时恢复断点提示） */
export async function checkUploadedChunks(
  fileHash: string,
  signal?: AbortSignal
): Promise<number[]> {
  const data = await authedJson<CheckResponse>(
    `/check?file_hash=${encodeURIComponent(fileHash)}`,
    { method: 'GET' },
    signal
  );
  return data.uploaded;
}

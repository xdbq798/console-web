import { useCallback, useRef, useState } from 'react';
import {
  ResumableUploader,
  type ChunkState,
  type UploadStatus,
  type UploadSuccess
} from '@/utils/resumableUpload';

export interface ResumableUploadState {
  status: UploadStatus;
  /** 上传进度（0-100，按已落盘分片计算） */
  progress: number;
  /** 指纹计算进度（0-100） */
  hashProgress: number;
  uploadedChunks: number;
  totalChunks: number;
  /** 分片状态数组（热力图渲染用） */
  chunkStates: ChunkState[];
  /** 本次上传开始时间戳（计算耗时用） */
  startedAt?: number;
  /** 上传成功时间戳（计算耗时用，onSuccess 回调中记录） */
  endedAt?: number;
  error?: string;
  result?: UploadSuccess;
}

const initialState: ResumableUploadState = {
  status: 'idle',
  progress: 0,
  hashProgress: 0,
  uploadedChunks: 0,
  totalChunks: 0,
  chunkStates: []
};

/** React 封装：状态机 + 进度 + 暂停/恢复/取消。 */
export function useResumableUpload() {
  const uploaderRef = useRef<ResumableUploader | null>(null);
  const [state, setState] = useState<ResumableUploadState>(initialState);

  const start = useCallback((file: File, chunkSize?: number) => {
    setState({ ...initialState, startedAt: Date.now() });
    const uploader = new ResumableUploader({
      file,
      chunkSize,
      callbacks: {
        onHashProgress: ({ hashed, total }) =>
          setState(prev =>
            prev.status === 'hashing'
              ? {
                  ...prev,
                  hashProgress: total ? Math.round((hashed / total) * 100) : 0
                }
              : prev
          ),
        onProgress: ({ uploaded, total, loaded }) =>
          setState(prev => ({
            ...prev,
            uploadedChunks: uploaded,
            totalChunks: total,
            progress: total
              ? Math.min(100, Math.round((loaded / file.size) * 100))
              : 0
          })),
        onChunkUpdate: states =>
          setState(prev => ({ ...prev, chunkStates: states })),
        onStatusChange: status => setState(prev => ({ ...prev, status })),
        // Date.now() 只在事件回调（非 render）中调用，写入 endedAt 供渲染阶段纯计算
        onSuccess: result =>
          setState(prev => ({
            ...prev,
            result,
            endedAt: Date.now(),
            progress: 100,
            error: undefined
          })),
        onError: error => setState(prev => ({ ...prev, error: error.message }))
      }
    });
    uploaderRef.current = uploader;
    // 失败已在 onError 记录到 state；这里吞掉 rejection 避免未处理 Promise
    return uploader.start().catch(() => undefined);
  }, []);

  const resume = useCallback(() => {
    // 失败已在 onError 记录到 state；这里吞掉 rejection 避免未处理 Promise
    return (
      uploaderRef.current?.resume().catch(() => undefined) ?? Promise.resolve()
    );
  }, []);

  const pause = useCallback(() => uploaderRef.current?.pause(), []);

  const cancel = useCallback(() => {
    uploaderRef.current?.cancel();
    uploaderRef.current = null;
    setState({ ...initialState });
  }, []);

  return { state, start, pause, resume, cancel };
}

import { message } from '@/utils/antd-global';
import { useResumableUpload } from '@/hooks/useResumableUpload';
import type { ChunkState, UploadStatus } from '@/utils/resumableUpload';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Progress,
  Select,
  Space,
  Typography,
  Upload
} from 'antd';
import {
  PauseCircleOutlined,
  PlayCircleOutlined,
  SendOutlined
} from '@ant-design/icons';
import { useState } from 'react';
import type { UploadFile } from 'antd';
import type { RcFile } from 'antd/es/upload';

const STATUS_TEXT: Record<UploadStatus, string> = {
  idle: '等待选择文件',
  hashing: '正在计算文件指纹…',
  uploading: '正在上传分片…',
  paused: '已暂停，可从断点继续',
  merging: '分片上传完成，正在合并…',
  success: '上传成功',
  error: '上传失败'
};

const CHUNK_SIZE_OPTIONS = [
  { value: 1 * 1024 * 1024, label: '1 MB' },
  { value: 5 * 1024 * 1024, label: '5 MB' },
  { value: 10 * 1024 * 1024, label: '10 MB' },
  { value: 20 * 1024 * 1024, label: '20 MB' }
];

/** 分片热力图配色：绿=已落盘，亮绿闪烁=传输中，灰=待上传 */
const CHUNK_COLORS: Record<ChunkState, string> = {
  done: '#2da44e',
  uploading: '#7ee787',
  pending: '#ebedf0'
};

const CHUNK_STATE_TEXT: Record<ChunkState, string> = {
  done: '已上传',
  uploading: '传输中',
  pending: '未上传'
};

const formatSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(2)} ${units[unit]}`;
};

/** 分片热力图（GitHub contributions 风格） */
const ChunkHeatmap = ({ states }: { states: ChunkState[] }) => {
  if (states.length === 0) return null;
  return (
    <div>
      <style>{`@keyframes chunk-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }`}</style>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
        {states.map((chunk, index) => (
          <span
            key={index}
            title={`分片 ${index}：${CHUNK_STATE_TEXT[chunk]}`}
            style={{
              width: 12,
              height: 12,
              borderRadius: 2,
              backgroundColor: CHUNK_COLORS[chunk],
              ...(chunk === 'uploading'
                ? { animation: 'chunk-pulse 1s ease-in-out infinite' }
                : {})
            }}
          />
        ))}
      </div>
      <Space size="middle" style={{ marginTop: 8 }}>
        {(['done', 'uploading', 'pending'] as ChunkState[]).map(chunkState => (
          <Space key={chunkState} size={4}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                backgroundColor: CHUNK_COLORS[chunkState],
                display: 'inline-block'
              }}
            />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {CHUNK_STATE_TEXT[chunkState]}
            </Typography.Text>
          </Space>
        ))}
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          共 {states.length} 片
        </Typography.Text>
      </Space>
    </div>
  );
};

/** 断点续传 + 秒传演示页：上传、暂停/恢复、刷新续传、秒传命中、分片热力图。 */
export default function UploadDemo() {
  const { state, start, pause, resume, cancel } = useResumableUpload();
  const [file, setFile] = useState<UploadFile | null>(null);
  /** 原生 File 单独保存：File 的 name/size 在原型链上，展开 spread 会丢失 */
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [chunkSize, setChunkSize] = useState(5 * 1024 * 1024);

  const busy = state.status === 'hashing' || state.status === 'uploading';
  const hasFile = Boolean(file);
  const canPause = state.status === 'uploading' || state.status === 'hashing';
  const canResume = state.status === 'paused';
  const showHeatmap =
    (state.status === 'uploading' ||
      state.status === 'paused' ||
      state.status === 'merging' ||
      state.status === 'success') &&
    state.chunkStates.length > 0;

  /** beforeUpload 阶段 originFileObj 尚未挂载，UploadFile 自身继承自原生 File */
  const toRawFile = (uploadFile: UploadFile): File =>
    (uploadFile.originFileObj ?? (uploadFile as unknown as File)) as File;

  const beforeUpload = (uploadFile: UploadFile) => {
    // 阻止 antd 自动上传，仅收集文件；原生 File 不做展开，避免丢失原型链属性
    const raw = toRawFile(uploadFile);
    setRawFile(raw);
    setFile({
      ...uploadFile,
      originFileObj: raw as RcFile,
      name: raw.name,
      size: raw.size
    });
    return false;
  };

  const handleStart = () => {
    if (!rawFile) {
      message.warning('请先选择文件');
      return;
    }
    void start(rawFile, chunkSize);
  };

  const handleResume = () => {
    void resume();
  };

  const handleDownload = () => {
    if (state.result?.downloadUrl)
      window.open(state.result.downloadUrl, '_blank');
  };

  // 渲染阶段纯计算：耗时在 onSuccess 回调中已写入 endedAt
  const durationText =
    state.startedAt && state.endedAt
      ? `${((state.endedAt - state.startedAt) / 1000).toFixed(1)} 秒`
      : undefined;

  return (
    <Card title="断点续传演示" style={{ maxWidth: 720, margin: '24px auto' }}>
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Upload
          beforeUpload={beforeUpload}
          maxCount={1}
          onRemove={() => {
            setFile(null);
            setRawFile(null);
          }}
          disabled={busy}
        >
          <Button disabled={busy}>选择文件</Button>
        </Upload>

        <Space wrap>
          <span>切片大小：</span>
          <Select
            value={chunkSize}
            options={CHUNK_SIZE_OPTIONS}
            onChange={setChunkSize}
            style={{ width: 120 }}
            disabled={busy}
          />
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={handleStart}
            disabled={!hasFile || busy || state.status === 'merging'}
          >
            开始上传
          </Button>
          <Button
            icon={<PauseCircleOutlined />}
            onClick={pause}
            disabled={!canPause}
          >
            暂停
          </Button>
          <Button
            icon={<PlayCircleOutlined />}
            onClick={handleResume}
            disabled={!canResume}
          >
            继续
          </Button>
          <Button
            danger
            onClick={cancel}
            disabled={busy || state.status === 'merging' || !hasFile}
          >
            取消
          </Button>
        </Space>

        {state.status === 'hashing' && (
          <>
            <Typography.Text type="secondary">
              正在计算 MD5 指纹（增量扫描，不占满内存）…
            </Typography.Text>
            <Progress percent={state.hashProgress} status="active" />
          </>
        )}

        {(state.status === 'uploading' ||
          state.status === 'paused' ||
          state.status === 'merging' ||
          state.status === 'success') && (
          <Progress
            percent={state.progress}
            status={state.status === 'success' ? 'success' : 'active'}
          />
        )}

        {showHeatmap && <ChunkHeatmap states={state.chunkStates} />}

        {state.status !== 'idle' && state.status !== 'hashing' && (
          <Typography.Text type="secondary">
            {STATUS_TEXT[state.status]}
            {(state.status === 'uploading' || state.status === 'paused') &&
              state.totalChunks > 0 &&
              `（${state.uploadedChunks}/${state.totalChunks} 分片已落盘）`}
          </Typography.Text>
        )}

        {state.error && (
          <Alert
            type="error"
            showIcon
            message="上传失败"
            description={state.error}
          />
        )}

        {state.result && (
          <Alert
            type="success"
            showIcon
            message={state.result.instant ? '秒传成功' : '上传成功'}
            description={
              state.result.instant
                ? '服务端已存在相同内容，本次未发送任何分片'
                : state.result.deduplicated
                  ? '复用了服务端同名同内容文件'
                  : '文件已合并落盘'
            }
            action={
              <Button size="small" onClick={handleDownload}>
                下载文件
              </Button>
            }
          />
        )}

        {state.result && rawFile && (
          <Card size="small" title="文件信息">
            <Descriptions
              size="small"
              column={1}
              items={[
                { key: 'name', label: '文件名', children: rawFile.name },
                {
                  key: 'size',
                  label: '大小',
                  children: `${formatSize(rawFile.size)}（${rawFile.size} 字节）`
                },
                ...(state.result.hash
                  ? [{ key: 'hash', label: 'MD5', children: state.result.hash }]
                  : []),
                {
                  key: 'chunks',
                  label: '分片',
                  children:
                    state.totalChunks > 0
                      ? `${state.totalChunks} 片 × ${formatSize(chunkSize)}`
                      : '—'
                },
                ...(durationText
                  ? [{ key: 'duration', label: '耗时', children: durationText }]
                  : []),
                {
                  key: 'path',
                  label: '落盘路径',
                  children: state.result.filePath
                },
                {
                  key: 'instant',
                  label: '上传方式',
                  children: state.result.instant
                    ? '秒传（服务端已有相同内容）'
                    : state.result.deduplicated
                      ? '去重复用（同名同内容）'
                      : '分片上传'
                }
              ]}
            />
          </Card>
        )}
      </Space>
    </Card>
  );
}

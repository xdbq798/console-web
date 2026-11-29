import { getNoticeById } from '@/api/notification';
import type { NoticeDetail, NoticeLevel } from '@/types/notification';
import { useRequest } from 'ahooks';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Flex,
  Result,
  Space,
  Tag,
  Typography
} from 'antd';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import { MdPreview } from 'md-editor-rt';
import 'md-editor-rt/lib/preview.css';
import { useContext } from 'react';
import type { FC } from 'react';
import { useParams } from 'react-router-dom';
import { ThemeContext } from '@/context/ThemeContext';

const levelTagMap: Record<NoticeLevel, { color: string; text: string }> = {
  info: { color: 'processing', text: '普通' },
  success: { color: 'success', text: '成功' },
  warning: { color: 'warning', text: '警告' },
  error: { color: 'error', text: '错误' }
};

const formatTime = (value: string | null) =>
  value ? dayjs(value).format('YYYY-MM-DD HH:mm:ss') : '-';

/** 通知正文渲染：与发布时的 md-editor-rt 编辑器预览保持同一渲染引擎。 */
const NoticeContentMarkdown: FC<{ content: string }> = ({ content }) => {
  const { defaultTheme } = useContext(ThemeContext);
  return (
    <MdPreview
      modelValue={content}
      theme={defaultTheme.mode === 'light' ? 'light' : 'dark'}
      language="zh-CN"
      noKatex
      noMermaid
    />
  );
};

/**
 * 通知详情页：展示通知完整内容，是弹窗“查看详情”按钮的跳转目标。
 */
const NoticeDetailPage: FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { data, loading, error } = useRequest(() => getNoticeById(id), {
    refreshDeps: [id]
  });

  if (error) {
    return (
      <Result
        status="404"
        title="通知不存在或暂不可见"
        subTitle={error.message}
        extra={
          <Link to="/notifications">
            <Button type="primary">返回通知列表</Button>
          </Link>
        }
      />
    );
  }

  const notice: NoticeDetail | undefined = data;

  return (
    <Card
      title="通知详情"
      loading={loading}
      extra={
        <Link to="/notifications">
          <Button>返回通知列表</Button>
        </Link>
      }
    >
      {!notice ? null : (
        <Flex gap="middle" vertical>
          <Space align="center" wrap>
            <Typography.Title level={4} style={{ margin: 0 }}>
              {notice.title}
            </Typography.Title>
            <Tag color={(levelTagMap[notice.level] ?? levelTagMap.info).color}>
              {(levelTagMap[notice.level] ?? levelTagMap.info).text}
            </Tag>
            <Tag color={notice.status === 'published' ? 'success' : 'warning'}>
              {notice.status === 'published' ? '已发布' : '待发布'}
            </Tag>
          </Space>
          <Descriptions
            bordered
            column={{ xs: 1, sm: 1, md: 2, lg: 2, xl: 3, xxl: 3 }}
            items={[
              {
                key: 'publish_at',
                label: '发布时间',
                children: formatTime(notice.publish_at)
              },
              {
                key: 'published_at',
                label: '实际广播时间',
                children: formatTime(notice.published_at)
              },
              {
                key: 'creator',
                label: '发布人',
                children: notice.creator_name || '-'
              }
            ]}
          />
          {notice.status === 'pending' && (
            <Alert
              type="info"
              showIcon
              message="该通知尚未广播，到达发布时间后系统将自动推送给所有用户"
            />
          )}
          <Card type="inner" title="通知内容">
            <NoticeContentMarkdown content={notice.content} />
          </Card>
        </Flex>
      )}
    </Card>
  );
};

export default NoticeDetailPage;

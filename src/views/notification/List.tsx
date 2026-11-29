import { cancelNotice, getNoticeList } from '@/api/notification';
import TableCard from '@/components/TableCard';
import { selectUser } from '@/store/user/userSlice';
import { useAppSelector } from '@/store/hooks';
import type {
  NoticeItem,
  NoticeLevel,
  NoticeQueryParams
} from '@/types/notification';
import { hasCapability } from '@/utils/permissions';
import { message } from '@/utils/antd-global';
import { useRequest } from 'ahooks';
import type { TableColumnsType } from 'antd';
import { Alert, Button, Flex, Popconfirm, Space, Tag } from 'antd';
import { BellOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import type { FC } from 'react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PublishForm from './components/PublishForm';

const levelTagMap: Record<NoticeLevel, { color: string; text: string }> = {
  info: { color: 'processing', text: '普通' },
  success: { color: 'success', text: '成功' },
  warning: { color: 'warning', text: '警告' },
  error: { color: 'error', text: '错误' }
};

const formatTime = (value: string | null) =>
  value ? dayjs(value).format('YYYY-MM-DD HH:mm:ss') : '-';

/**
 * 通知列表页：管理员可发布、撤销通知；普通用户查看已发布列表。
 * 列表数据按权限自动过滤（后端最终鉴权）。
 */
const NoticeListPage: FC = () => {
  const { userInfo } = useAppSelector(selectUser);
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [pagination, setPagination] = useState<NoticeQueryParams>({
    page: 1,
    pageSize: 10
  });

  const canPublish = hasCapability(userInfo, 'api:notifications:create');
  const canCancel = hasCapability(userInfo, 'api:notifications:delete');

  const { data, loading, error, refresh } = useRequest(
    () => getNoticeList(pagination),
    {
      refreshDeps: [pagination],
      onSuccess: result => {
        const lastPage = Math.max(1, result.total_pages);
        if (pagination.page > lastPage) {
          setPagination(previous => ({ ...previous, page: lastPage }));
        }
      }
    }
  );

  const {
    loading: cancelling,
    error: cancelError,
    runAsync: removeNotice
  } = useRequest(cancelNotice, {
    manual: true,
    onSuccess: () => {
      message.success('通知已撤销');
      refresh();
    }
  });

  const columns = useMemo<TableColumnsType<NoticeItem>>(
    () => [
      {
        title: '标题',
        key: 'title',
        dataIndex: 'title',
        ellipsis: true
      },
      {
        title: '级别',
        key: 'level',
        dataIndex: 'level',
        width: 90,
        render: (level: NoticeLevel) => {
          const tag = levelTagMap[level] ?? levelTagMap.info;
          return <Tag color={tag.color}>{tag.text}</Tag>;
        }
      },
      {
        title: '状态',
        key: 'status',
        dataIndex: 'status',
        width: 100,
        render: (status: NoticeItem['status']) =>
          status === 'published' ? (
            <Tag color="success">已发布</Tag>
          ) : (
            <Tag color="warning">待发布</Tag>
          )
      },
      {
        title: '发布时间',
        key: 'publish_at',
        dataIndex: 'publish_at',
        width: 180,
        render: formatTime
      },
      {
        title: '实际广播时间',
        key: 'published_at',
        dataIndex: 'published_at',
        width: 180,
        render: formatTime
      },
      {
        title: '发布人',
        key: 'creator_name',
        dataIndex: 'creator_name',
        width: 120,
        render: (name: NoticeItem['creator_name']) => name || '-'
      },
      {
        title: '操作',
        key: 'action',
        width: 160,
        render: (_, record) => (
          <Space>
            <Link to={`/notifications/${record.id}`}>详情</Link>
            {canCancel && record.status === 'pending' && (
              <Popconfirm
                title={`确定撤销通知“${record.title}”吗？`}
                description="撤销后该通知不会再广播，且无法恢复。"
                okText="撤销"
                cancelText="取消"
                onConfirm={() => removeNotice(record.id).catch(() => undefined)}
              >
                <Button
                  type="link"
                  danger
                  loading={cancelling}
                  disabled={cancelling}
                >
                  撤销
                </Button>
              </Popconfirm>
            )}
          </Space>
        )
      }
    ],
    [canCancel, cancelling, removeNotice]
  );

  const handlePageChange = (page: number, pageSize: number) => {
    setPagination(previous => ({
      ...previous,
      status: previous.status,
      page: pageSize === previous.pageSize ? page : 1,
      pageSize
    }));
  };

  return (
    <Flex gap="middle" vertical>
      {cancelError && (
        <Alert
          type="error"
          showIcon
          title="撤销通知失败，请重试"
          description={cancelError.message}
        />
      )}
      {error && (
        <Alert
          type="error"
          showIcon
          title="获取通知列表失败，请点击刷新重试"
          description={error.message}
        />
      )}
      <TableCard<NoticeItem>
        tableCardTitle="通知列表"
        data={error ? [] : data?.items || []}
        columns={columns}
        isFetching={loading}
        refreshHandle={refresh}
        extra={
          canPublish
            ? [
                <Button
                  key="publish"
                  type="primary"
                  icon={<BellOutlined />}
                  onClick={() => setIsPublishOpen(true)}
                >
                  发布通知
                </Button>
              ]
            : []
        }
        tableProps={{
          rowKey: 'id',
          scroll: { x: 'max-content' },
          locale: {
            emptyText: error ? '通知列表加载失败' : '暂无通知'
          },
          pagination: {
            current: pagination.page,
            pageSize: pagination.pageSize,
            total: data?.total || 0,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50, 100],
            showTotal: (total, range) => `${range[0]}-${range[1]}/${total}条`,
            onChange: handlePageChange
          }
        }}
      />
      {isPublishOpen && (
        <PublishForm
          onSaved={() => {
            message.success('通知已创建，到达发布时间后自动全员推送');
            setIsPublishOpen(false);
            refresh();
          }}
          onCancel={() => setIsPublishOpen(false)}
        />
      )}
    </Flex>
  );
};

export default NoticeListPage;

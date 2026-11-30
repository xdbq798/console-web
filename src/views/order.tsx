import {
  createOrder,
  deleteOrder,
  getOrderStats,
  getOrders,
  updateOrder
} from '@/api/order';
import TableCard from '@/components/TableCard';
import type { OrderInfo, OrderStats, OrderStatus } from '@/types/order';
import { hasCapability } from '@/utils/permissions';
import { HttpError } from '@/utils/http';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/user/userSlice';
import { useRequest } from 'ahooks';
import {
  App,
  Button,
  Card,
  Flex,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Statistic,
  Tag,
  Typography
} from 'antd';
import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

const formatAmount = (amount: string | number): string =>
  `¥${Number(amount).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`;

const STATUS_COLORS: Record<OrderStatus, string> = {
  pending: 'gold',
  processing: 'processing',
  completed: 'success',
  cancelled: 'default'
};

const ALL_STATUSES: OrderStatus[] = [
  'pending',
  'processing',
  'completed',
  'cancelled'
];

interface FormValues {
  title?: string;
  amount?: number | null;
  status?: OrderStatus;
  remark?: string;
}

/**
 * 订单管理页：数据范围（全部/部门/本人）由服务端过滤，
 * 本页只做功能按钮级权限（api:order:read/create/update/delete）。
 */
const OrderPage = () => {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { userInfo } = useAppSelector(selectUser);
  const [query, setQuery] = useState({
    page: 1,
    pageSize: 10
  });
  const [editing, setEditing] = useState<OrderInfo | null>(null);
  const [creating, setCreating] = useState(false);
  const [formValues, setFormValues] = useState<FormValues>({});

  const can = (action: string) =>
    hasCapability(userInfo, `api:order:${action}`);
  const permissions = {
    create: can('create'),
    edit: can('update'),
    delete: can('delete')
  };

  const { data, loading, error, refresh } = useRequest(() => getOrders(query), {
    refreshDeps: [query],
    onSuccess: result => {
      const lastPage = Math.max(1, result.total_pages);
      if (query.page > lastPage) {
        setQuery(previous => ({ ...previous, page: lastPage }));
      }
    }
  });

  // 统计面板：范围内视角默认展示；global_stats 由后端决定是否返回
  // （ALL 范围用户，豁免查询），前端只做展示切换。
  const { data: statsData, refresh: refreshStats } = useRequest(
    () => getOrderStats(),
    {
      onError: () => {} // 统计失败不影响列表功能
    }
  );
  const [statsView, setStatsView] = useState<'scoped' | 'global'>('scoped');
  const hasGlobal = Boolean(statsData?.global_stats);
  const stats: OrderStats | null = statsData
    ? statsView === 'global' && statsData.global_stats
      ? statsData.global_stats
      : statsData.stats
    : null;

  const [submitting, setSubmitting] = useState(false);

  const closeForm = () => {
    setCreating(false);
    setEditing(null);
    setFormValues({});
  };

  const openCreate = () => {
    setFormValues({ status: 'pending' });
    setCreating(true);
  };

  const openEdit = (record: OrderInfo) => {
    setFormValues({
      title: record.title,
      amount: Number(record.amount),
      status: record.status,
      remark: record.remark ?? undefined
    });
    setEditing(record);
  };

  const handleSubmit = async () => {
    if (!formValues.title?.trim()) {
      message.warning(t('pages.order.titleRequired'));
      return;
    }
    if (
      formValues.amount == null ||
      Number.isNaN(formValues.amount) ||
      formValues.amount < 0
    ) {
      message.warning(t('pages.order.amountRequired'));
      return;
    }
    if (!formValues.status) {
      message.warning(t('pages.order.statusRequired'));
      return;
    }
    setSubmitting(true);
    try {
      const body = {
        title: formValues.title.trim(),
        amount: formValues.amount,
        status: formValues.status,
        remark: formValues.remark?.trim() || null
      };
      if (editing) {
        await updateOrder(editing.id, body);
        message.success(t('pages.order.updateSuccess'));
      } else {
        await createOrder(body);
        message.success(t('pages.order.createSuccess'));
      }
      closeForm();
      refresh();
      refreshStats();
    } catch (err) {
      if (err instanceof HttpError) {
        message.error(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (record: OrderInfo) => {
    try {
      await deleteOrder(record.id);
      message.success(t('pages.order.deleteSuccess'));
      refresh();
      refreshStats();
    } catch (err) {
      if (err instanceof HttpError) {
        message.error(err.message);
      }
    }
  };

  const columns: TableColumnsType<OrderInfo> = [
    { title: 'ID', key: 'id', dataIndex: 'id', width: 80 },
    {
      title: t('pages.order.colTitle'),
      key: 'title',
      dataIndex: 'title',
      ellipsis: true
    },
    {
      title: t('pages.order.colAmount'),
      key: 'amount',
      dataIndex: 'amount',
      render: amount =>
        `¥${Number(amount).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`
    },
    {
      title: t('pages.order.colStatus'),
      key: 'status',
      dataIndex: 'status',
      render: status => (
        <Tag color={STATUS_COLORS[status as OrderStatus]}>
          {t(`pages.order.status.${status}`)}
        </Tag>
      )
    },
    {
      title: t('pages.order.colOwner'),
      key: 'owner_name',
      dataIndex: 'owner_name',
      render: name => name ?? '-'
    },
    {
      title: t('pages.order.colDept'),
      key: 'dept_name',
      dataIndex: 'dept_name',
      render: name => name ?? '-'
    },
    {
      title: t('pages.order.colCreatedAt'),
      key: 'created_at',
      dataIndex: 'created_at',
      render: value => dayjs(value).format('YYYY-MM-DD HH:mm')
    },
    {
      title: t('common.actions'),
      key: 'action',
      render: (_, record) => (
        <Space size="small">
          {permissions.edit && (
            <Button type="link" size="small" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
          )}
          {permissions.delete && (
            <Popconfirm
              title={t('pages.order.deleteConfirm')}
              okText={t('common.ok')}
              cancelText={t('common.cancel')}
              onConfirm={() => handleDelete(record)}
            >
              <Button type="link" size="small" danger>
                {t('common.delete')}
              </Button>
            </Popconfirm>
          )}
        </Space>
      )
    }
  ];

  return (
    <Flex gap="middle" vertical>
      <OrderStatsPanel
        stats={stats}
        scope={statsData?.scope}
        hasGlobal={hasGlobal}
        view={statsView}
        onViewChange={setStatsView}
      />
      {error && (
        <Flex>
          <span>{t('pages.order.loadFailed')}</span>
        </Flex>
      )}
      <TableCard<OrderInfo>
        tableCardTitle={t('pages.order.title')}
        data={error ? [] : data?.items || []}
        columns={columns}
        isFetching={loading}
        createHandle={permissions.create ? openCreate : undefined}
        createDisabled={submitting}
        refreshHandle={refresh}
        tableProps={{
          rowKey: 'id',
          scroll: { x: 'max-content' },
          pagination: {
            total: error ? 0 : data?.total || 0,
            showTotal: (total, range) =>
              t('pages.order.paginationTotal', {
                total,
                range: `${range[0]}-${range[1]}`
              }),
            current: query.page,
            pageSize: query.pageSize,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50, 100],
            onChange: (page, pageSize) =>
              setQuery(previous => ({
                ...previous,
                page: pageSize === previous.pageSize ? page : 1,
                pageSize
              }))
          }
        }}
      />
      {(creating || editing) && (
        <OrderForm
          editing={editing}
          values={formValues}
          submitting={submitting}
          onChange={setFormValues}
          onSubmit={handleSubmit}
          onCancel={closeForm}
        />
      )}
    </Flex>
  );
};

interface OrderFormProps {
  editing: OrderInfo | null;
  values: FormValues;
  submitting: boolean;
  onChange: (values: FormValues) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

/** 订单创建/编辑弹窗；归属字段由后端固化，表单只含业务字段。 */
const OrderForm = ({
  editing,
  values,
  submitting,
  onChange,
  onSubmit,
  onCancel
}: OrderFormProps) => {
  const { t } = useTranslation();
  return (
    <Modal
      open
      title={
        editing ? t('pages.order.editTitle') : t('pages.order.createTitle')
      }
      confirmLoading={submitting}
      onOk={onSubmit}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Flex vertical gap={12}>
        <label>
          {t('pages.order.colTitle')}
          <Input
            value={values.title}
            maxLength={200}
            onChange={event =>
              onChange({ ...values, title: event.target.value })
            }
          />
        </label>
        <label>
          {t('pages.order.colAmount')}
          <InputNumber
            style={{ width: '100%' }}
            min={0}
            precision={2}
            value={values.amount}
            onChange={amount => onChange({ ...values, amount })}
          />
        </label>
        <label>
          {t('pages.order.colStatus')}
          <Select<OrderStatus>
            style={{ width: '100%' }}
            value={values.status}
            onChange={status => onChange({ ...values, status })}
            options={ALL_STATUSES.map(status => ({
              value: status,
              label: t(`pages.order.status.${status}`)
            }))}
          />
        </label>
        <label>
          {t('pages.order.colRemark')}
          <Input.TextArea
            rows={3}
            maxLength={2000}
            value={values.remark}
            onChange={event =>
              onChange({ ...values, remark: event.target.value })
            }
          />
        </label>
        <span style={{ color: 'rgba(0,0,0,0.45)' }}>
          {t('pages.order.ownershipHint')}
        </span>
      </Flex>
    </Modal>
  );
};

interface OrderStatsPanelProps {
  stats: OrderStats | null;
  scope?: string;
  hasGlobal: boolean;
  view: 'scoped' | 'global';
  onViewChange: (view: 'scoped' | 'global') => void;
}

/**
 * 订单统计面板：默认展示当前数据范围视角；global_stats 为后端
 * 豁免查询结果（仅 ALL 范围用户返回），切换仅是展示，不含权限逻辑。
 */
const OrderStatsPanel = ({
  stats,
  scope,
  hasGlobal,
  view,
  onViewChange
}: OrderStatsPanelProps) => {
  const { t } = useTranslation();
  return (
    <Card
      size="small"
      title={
        <Space size="small">
          <span>{t('pages.order.stats.title')}</span>
          {scope && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t('pages.order.stats.currentScope')}: {scope}
            </Typography.Text>
          )}
        </Space>
      }
      extra={
        hasGlobal ? (
          <Segmented<'scoped' | 'global'>
            size="small"
            value={view}
            onChange={onViewChange}
            options={[
              { value: 'scoped', label: t('pages.order.stats.viewScoped') },
              { value: 'global', label: t('pages.order.stats.viewGlobal') }
            ]}
          />
        ) : undefined
      }
    >
      {!stats || stats.total_count === 0 ? (
        <Typography.Text type="secondary">
          {t('pages.order.stats.noData')}
        </Typography.Text>
      ) : (
        <Space size="large" wrap align="start">
          <Statistic
            title={t('pages.order.stats.totalCount')}
            value={stats.total_count}
          />
          <Statistic
            title={t('pages.order.stats.totalAmount')}
            value={formatAmount(stats.total_amount)}
          />
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t('pages.order.stats.byStatus')}
            </Typography.Text>
            <div>
              {stats.by_status.map(entry => (
                <Tag
                  key={entry.status}
                  color={STATUS_COLORS[entry.status as OrderStatus]}
                >
                  {t(`pages.order.status.${entry.status}`)} × {entry.count}
                </Tag>
              ))}
            </div>
          </div>
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t('pages.order.stats.byDept')}
            </Typography.Text>
            <div>
              {stats.by_dept.slice(0, 8).map(entry => (
                <Tag key={entry.dept_id}>
                  {entry.dept_name ?? entry.dept_id} × {entry.count}（
                  {formatAmount(entry.total_amount)}）
                </Tag>
              ))}
            </div>
          </div>
        </Space>
      )}
    </Card>
  );
};

export default OrderPage;

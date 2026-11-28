import {
  getPermissionById,
  getPermissionPage,
  removePermission
} from '@/api/permission';
import QueryForm, {
  FieldType,
  type QueryFormField
} from '@/components/QueryForm';
import TableCard from '@/components/TableCard';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/user/userSlice';
import type { PageBaseParams, PermissionIdType } from '@/types/common';
import type { PermissionInfo, PermissionQueryParams } from '@/types/permission';
import { sizeTypeMap } from '@/types/types';
import { useRequest } from 'ahooks';
import type { TableColumnsType } from 'antd';
import {
  Alert,
  Button,
  Descriptions,
  Flex,
  Modal,
  Popconfirm,
  Space,
  Tag,
  Tooltip
} from 'antd';
import { message } from '@/utils/antd-global';
import dayjs from 'dayjs';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import PermissionForm from './components/PermissionForm';
import { hasCapability } from '@/utils/permissions';
import { HttpError } from '@/utils/http';
import PermissionRoles from './components/PermissionRoles';

/**
 * 权限管理页面，提供详情查看、新增、编辑、删除和列表查询。
 */
const PermissionPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { userInfo } = useAppSelector(selectUser);
  const [queryParams, setQueryParams] = useState<PermissionQueryParams>({
    page: 1,
    pageSize: 10
  });
  const { page: current, pageSize } = queryParams;
  const [formOpen, setFormOpen] = useState(false);
  const [editingPermission, setEditingPermission] =
    useState<PermissionInfo | null>(null);
  const [viewingPermission, setViewingPermission] =
    useState<PermissionInfo | null>(null);
  const [associationPermission, setAssociationPermission] =
    useState<PermissionInfo | null>(null);
  // 自动加载权限数据，并在组件卸载时停止更新请求状态。
  const { data, loading, error, refresh } = useRequest(
    () => getPermissionPage(queryParams),
    {
      refreshDeps: [queryParams],
      onSuccess: result => {
        const lastPage = Math.max(1, result.total_pages);
        if (current > lastPage) {
          setQueryParams(previous => ({ ...previous, page: lastPage }));
        }
      }
    }
  );

  const canCreate = hasCapability(userInfo, 'api:permission:create');
  const canUpdate = hasCapability(userInfo, 'api:permission:update');
  const canDelete = hasCapability(userInfo, 'api:permission:delete');
  const canViewRoles =
    hasCapability(userInfo, 'api:role:read') ||
    hasCapability(userInfo, 'api:role:assign-permission');

  const {
    loading: detailLoading,
    params: detailParams,
    run: loadDetail
  } = useRequest(
    (permissionId: PermissionIdType, action: 'view' | 'edit') => {
      // action 随请求保存，响应只打开本次操作对应的弹窗。
      void action;
      return getPermissionById(permissionId);
    },
    {
      manual: true,
      onSuccess: (permission, [, action]) => {
        if (action === 'edit') {
          if (!permission.is_editable) {
            message.warning(t('pages.permission.notEditable'));
            refresh();
            return;
          }
          setEditingPermission(permission);
          setFormOpen(true);
        } else {
          setViewingPermission(permission);
        }
      }
    }
  );

  const {
    loading: deleting,
    params: deleteParams,
    runAsync: deletePermission
  } = useRequest(removePermission, {
    manual: true,
    onSuccess: () => {
      message.success(t('pages.permission.deleteSuccess'));
      refresh();
    },
    onError: cause => {
      if (cause instanceof HttpError && cause.status === 409) refresh();
    }
  });

  /** 打开新增表单，默认允许新权限后续编辑和删除。 */
  const handleCreate = useCallback(() => {
    setEditingPermission(null);
    setFormOpen(true);
  }, []);

  /** 保存成功后关闭表单并重新获取列表，保留当前查询条件。 */
  const handleSaved = () => {
    setFormOpen(false);
    refresh();
  };

  const fields = useMemo<QueryFormField[]>(
    () => [
      {
        type: FieldType.input,
        formItem: {
          name: 'keyword',
          label: t('pages.permission.keyword')
        },
        filed: {
          allowClear: true,
          maxLength: 256,
          placeholder: t('pages.permission.keyword.placeholder')
        }
      },
      ...['name', 'display_name'].map(name => ({
        type: FieldType.input,
        formItem: {
          name,
          label: t(
            name === 'name'
              ? 'pages.permission.name'
              : 'pages.permission.displayName'
          )
        },
        filed: {
          allowClear: true,
          maxLength: name === 'name' ? 128 : 256,
          placeholder: t('com.query.form.inputPlaceholder', {
            label: t(
              name === 'name'
                ? 'pages.permission.name'
                : 'pages.permission.displayName'
            )
          })
        }
      })),
      ...[
        ['is_editable', 'pages.permission.isEditable'],
        ['is_deletable', 'pages.permission.isDeletable']
      ].map(([name, label]) => ({
        type: FieldType.select,
        formItem: { name, label: t(label) },
        filed: {
          allowClear: true,
          placeholder: t('com.query.form.all'),
          options: [
            { value: 'true', label: t('pages.permission.yes') },
            { value: 'false', label: t('pages.permission.no') }
          ]
        }
      }))
    ],
    [t]
  );

  const columns = useMemo<TableColumnsType<PermissionInfo>>(
    () => [
      { title: 'ID', key: 'id', dataIndex: 'id', width: 80 },
      {
        title: t('pages.permission.name'),
        key: 'name',
        dataIndex: 'name',
        ellipsis: true
      },
      {
        title: t('pages.permission.displayName'),
        key: 'display_name',
        dataIndex: 'display_name',
        ellipsis: true
      },
      {
        title: t('pages.permission.description'),
        key: 'description',
        dataIndex: 'description',
        ellipsis: true,
        render: (description: PermissionInfo['description']) =>
          description || '-'
      },
      {
        title: t('pages.permission.isEditable'),
        key: 'is_editable',
        dataIndex: 'is_editable',
        width: 100,
        render: (isEditable: boolean) => (
          <Tag color={isEditable ? 'green' : 'default'}>
            {t(isEditable ? 'pages.permission.yes' : 'pages.permission.no')}
          </Tag>
        )
      },
      {
        title: t('pages.permission.isDeletable'),
        key: 'is_deletable',
        dataIndex: 'is_deletable',
        width: 100,
        render: (isDeletable: boolean) => (
          <Tag color={isDeletable ? 'green' : 'default'}>
            {t(isDeletable ? 'pages.permission.yes' : 'pages.permission.no')}
          </Tag>
        )
      },
      {
        title: t('pages.permission.roleCount'),
        key: 'role_count',
        dataIndex: 'role_count',
        width: 120,
        render: (count: number, record) => (
          <Tooltip
            title={
              !canViewRoles
                ? t('pages.permission.viewRolesRequiresPermission')
                : undefined
            }
          >
            <Button
              type="link"
              disabled={!canViewRoles || deleting}
              onClick={() => setAssociationPermission(record)}
            >
              {count}
            </Button>
          </Tooltip>
        )
      },
      {
        title: t('pages.permission.createdAt'),
        key: 'created_at',
        dataIndex: 'created_at',
        width: 180,
        render: (createdAt: string) =>
          dayjs(createdAt).format('YYYY-MM-DD HH:mm:ss')
      },
      {
        title: t('pages.permission.updatedAt'),
        key: 'updated_at',
        dataIndex: 'updated_at',
        width: 180,
        render: (updatedAt: string) =>
          dayjs(updatedAt).format('YYYY-MM-DD HH:mm:ss')
      },
      {
        title: t('pages.permission.actions'),
        key: 'actions',
        fixed: 'right',
        width: 210,
        render: (_, record) => (
          <Space size="small">
            <Button
              type="link"
              loading={
                detailLoading &&
                detailParams[0] === record.id &&
                detailParams[1] === 'view'
              }
              disabled={deleting || formOpen}
              onClick={() => loadDetail(record.id, 'view')}
            >
              {t('pages.permission.view')}
            </Button>
            {canUpdate && (
              <Button
                type="link"
                disabled={!record.is_editable || deleting || formOpen}
                loading={
                  detailLoading &&
                  detailParams[0] === record.id &&
                  detailParams[1] === 'edit'
                }
                onClick={() => loadDetail(record.id, 'edit')}
              >
                {t('pages.permission.edit')}
              </Button>
            )}
            {canDelete && (
              <Popconfirm
                title={t('pages.permission.deleteConfirm')}
                description={t('pages.permission.deleteDescription', {
                  name: record.display_name
                })}
                okText={t('common.ok')}
                cancelText={t('common.cancel')}
                disabled={
                  !record.is_deletable ||
                  record.role_count > 0 ||
                  deleting ||
                  formOpen ||
                  detailLoading
                }
                onConfirm={() =>
                  deletePermission(record.id).catch(() => undefined)
                }
              >
                <Tooltip
                  title={
                    !record.is_deletable
                      ? t('pages.permission.notDeletable')
                      : record.role_count > 0
                        ? t('pages.permission.inUse', {
                            count: record.role_count
                          })
                        : undefined
                  }
                >
                  <Button
                    type="link"
                    danger
                    disabled={
                      !record.is_deletable ||
                      record.role_count > 0 ||
                      deleting ||
                      formOpen ||
                      detailLoading
                    }
                    loading={deleting && deleteParams[0] === record.id}
                  >
                    {t('pages.permission.delete')}
                  </Button>
                </Tooltip>
              </Popconfirm>
            )}
          </Space>
        )
      }
    ],
    [
      t,
      canUpdate,
      canDelete,
      canViewRoles,
      detailLoading,
      detailParams,
      loadDetail,
      deleting,
      deleteParams,
      deletePermission,
      formOpen
    ]
  );

  /** 提交查询条件，并从第一页展示筛选结果。 */
  const handleQuery = (
    values: Omit<PermissionQueryParams, keyof PageBaseParams>
  ) => {
    setQueryParams({ ...values, page: 1, pageSize });
  };

  /** 清空查询条件，并恢复默认分页配置。 */
  const handleReset = () => {
    setQueryParams({ page: 1, pageSize: 10 });
  };

  return (
    <Flex gap="middle" vertical>
      <QueryForm<Omit<PermissionQueryParams, keyof PageBaseParams>>
        fields={fields}
        onQuery={handleQuery}
        onReset={handleReset}
        isFetching={loading}
      />
      {error && (
        <Alert
          type="error"
          showIcon
          title={t('pages.permission.loadFailure')}
          action={
            <Button onClick={refresh} loading={loading}>
              {t('pages.permission.retry')}
            </Button>
          }
        />
      )}
      <TableCard<PermissionInfo>
        key={i18n.language}
        tableCardTitle={t('pages.permission.title')}
        data={error ? [] : (data?.items ?? [])}
        columns={columns}
        size={sizeTypeMap.small}
        isFetching={loading}
        refreshHandle={refresh}
        createHandle={canCreate ? handleCreate : undefined}
        createDisabled={deleting || detailLoading || formOpen}
        tableProps={{
          rowKey: 'id',
          scroll: { x: 'max-content' },
          pagination: {
            total: data?.total ?? 0,
            current,
            pageSize,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50, 100],
            disabled: loading,
            showTotal: (total, range) =>
              t('pages.permission.total', {
                start: range[0],
                end: range[1],
                total
              }),
            onChange: (page, nextPageSize) => {
              setQueryParams(previous => ({
                ...previous,
                page: nextPageSize === pageSize ? page : 1,
                pageSize: nextPageSize
              }));
            }
          }
        }}
      />
      {formOpen && (
        <PermissionForm
          permission={editingPermission}
          onCancel={() => setFormOpen(false)}
          onSuccess={handleSaved}
        />
      )}
      {viewingPermission && (
        <Modal
          open
          title={t('pages.permission.detailTitle')}
          onCancel={() => setViewingPermission(null)}
          footer={
            <Button onClick={() => setViewingPermission(null)}>
              {t('pages.permission.close')}
            </Button>
          }
        >
          <Descriptions
            bordered
            column={1}
            items={[
              { key: 'id', label: 'ID', children: viewingPermission.id },
              {
                key: 'name',
                label: t('pages.permission.name'),
                children: viewingPermission.name
              },
              {
                key: 'display_name',
                label: t('pages.permission.displayName'),
                children: viewingPermission.display_name
              },
              {
                key: 'description',
                label: t('pages.permission.description'),
                children: viewingPermission.description || '-'
              },
              {
                key: 'is_editable',
                label: t('pages.permission.isEditable'),
                children: t(
                  viewingPermission.is_editable
                    ? 'pages.permission.yes'
                    : 'pages.permission.no'
                )
              },
              {
                key: 'is_deletable',
                label: t('pages.permission.isDeletable'),
                children: t(
                  viewingPermission.is_deletable
                    ? 'pages.permission.yes'
                    : 'pages.permission.no'
                )
              },
              {
                key: 'role_count',
                label: t('pages.permission.roleCount'),
                children: (
                  <Button
                    type="link"
                    disabled={!canViewRoles}
                    onClick={() => {
                      setAssociationPermission(viewingPermission);
                      setViewingPermission(null);
                    }}
                  >
                    {viewingPermission.role_count}
                  </Button>
                )
              },
              {
                key: 'created_at',
                label: t('pages.permission.createdAt'),
                children: dayjs(viewingPermission.created_at).format(
                  'YYYY-MM-DD HH:mm:ss'
                )
              },
              {
                key: 'updated_at',
                label: t('pages.permission.updatedAt'),
                children: dayjs(viewingPermission.updated_at).format(
                  'YYYY-MM-DD HH:mm:ss'
                )
              }
            ]}
          />
        </Modal>
      )}
      {associationPermission && (
        <PermissionRoles
          permission={associationPermission}
          onClose={() => {
            setAssociationPermission(null);
            refresh();
          }}
          onChanged={refresh}
        />
      )}
    </Flex>
  );
};

export default PermissionPage;

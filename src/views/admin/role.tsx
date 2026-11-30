import {
  createRole,
  deleteRole,
  getRoleDetail,
  getRoleList,
  updateRole
} from '@/api/role';
import QueryForm, {
  FieldType,
  type QueryFormField
} from '@/components/QueryForm';
import TableCard from '@/components/TableCard';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/user/userSlice';
import { hasCapability } from '@/utils/permissions';
import type { PageBaseParams } from '@/types/common';
import type { RoleCreateBody, RoleInfo, RoleQueryParams } from '@/types/role';
import { useRequest } from 'ahooks';
import {
  Alert,
  Button,
  Flex,
  Form,
  message,
  Popconfirm,
  Space,
  Tag,
  Tooltip,
  type TableColumnsType
} from 'antd';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import RoleDetail from './components/RoleDetail';
import RoleForm from './components/RoleForm';
import RoleDataScopeForm from './components/RoleDataScopeForm';
import RolePermissionForm from './components/RolePermissionForm';
import RoleUsers from './components/RoleUsers';
import { HttpError } from '@/utils/http';

const DEFAULT_PAGE_PARAMS: PageBaseParams = {
  page: 1,
  pageSize: 10
};

/** 角色管理页面，提供查询、新增、编辑、删除及服务端分页。 */
const Role: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { userInfo } = useAppSelector(selectUser);
  const [messageApi, messageContextHolder] = message.useMessage();
  const [form] = Form.useForm<RoleCreateBody>();
  const [formOpen, setFormOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleInfo | null>(null);
  const [formError, setFormError] = useState('');
  const [actionError, setActionError] = useState('');
  const [detailOpen, setDetailOpen] = useState(false);
  const [permissionRole, setPermissionRole] = useState<RoleInfo | null>(null);
  const [scopeRole, setScopeRole] = useState<RoleInfo | null>(null);
  const [associationRole, setAssociationRole] = useState<RoleInfo | null>(null);
  const canViewUsers =
    hasCapability(userInfo, 'api:user:read') ||
    hasCapability(userInfo, 'api:user:assign-role');
  const [queryParams, setQueryParams] =
    useState<RoleQueryParams>(DEFAULT_PAGE_PARAMS);

  // 首次进入页面自动查询；刷新沿用当前分页参数。
  const { data, loading, error, refresh } = useRequest(
    () => getRoleList(queryParams),
    {
      refreshDeps: [queryParams],
      onSuccess: result => {
        const lastPage = Math.max(1, result.total_pages);
        if (queryParams.page > lastPage) {
          setQueryParams(previous => ({ ...previous, page: lastPage }));
        }
      }
    }
  );
  const current = queryParams.page;
  const pageSize = queryParams.pageSize;

  const fields = useMemo<QueryFormField[]>(
    () => [
      ...['name', 'display_name'].map(name => ({
        type: FieldType.input,
        formItem: {
          name,
          label: t(name === 'name' ? 'pages.role.name' : 'common.displayName')
        },
        filed: {
          allowClear: true,
          maxLength: name === 'name' ? 64 : 128,
          placeholder: t('com.query.form.inputPlaceholder', {
            label: t(name === 'name' ? 'pages.role.name' : 'common.displayName')
          })
        }
      })),
      ...[
        [
          'is_active',
          'common.status',
          'pages.role.active',
          'pages.role.inactive'
        ],
        ['is_editable', 'common.isEditable', 'common.yes', 'common.no'],
        ['is_deletable', 'common.isDeletable', 'common.yes', 'common.no']
      ].map(([name, label, yes, no]) => ({
        type: FieldType.select,
        formItem: { name, label: t(label) },
        filed: {
          allowClear: true,
          placeholder: t('com.query.form.all'),
          options: [
            { value: 'true', label: t(yes) },
            { value: 'false', label: t(no) }
          ]
        }
      }))
    ],
    [t]
  );
  const { loading: saving, runAsync: saveRole } = useRequest(
    async (values: RoleCreateBody) => {
      const body = {
        display_name: values.display_name.trim(),
        description: values.description?.trim() || null,
        is_active: values.is_active
      };
      // 更新请求只发送允许编辑的字段，角色标识保持不变。
      return editingRole
        ? updateRole(editingRole.id, body)
        : createRole({ ...body, name: values.name.trim() });
    },
    { manual: true }
  );
  const { loading: deleting, runAsync: removeRole } = useRequest(deleteRole, {
    manual: true
  });
  const {
    data: detail,
    loading: detailLoading,
    error: detailError,
    run: loadDetail,
    refresh: refreshDetail,
    cancel: cancelDetail,
    mutate: mutateDetail
  } = useRequest(getRoleDetail, { manual: true });
  const busy = saving || deleting;

  // 页面按登录用户的接口权限展示操作入口，后端仍负责最终授权校验。
  const permissions = useMemo(() => {
    const can = (action: string) =>
      hasCapability(userInfo, `api:role:${action}`);
    return {
      create: can('create'),
      edit: can('update'),
      delete: can('delete'),
      assign: can('assign-permission'),
      assignScope: can('assign-scope')
    };
  }, [userInfo]);

  /** 将角色业务错误转换为当前语言，其他错误保留接口提供的信息。 */
  const getErrorMessage = useCallback(
    (cause: unknown) => {
      const errorMessage = cause instanceof Error ? cause.message : '';
      const errors: Record<string, string> = {
        'Role name already exists': 'pages.role.nameExists',
        'Role not found': 'pages.role.notFound',
        'Role cannot be edited': 'pages.role.cannotEdit',
        'Role cannot be deleted': 'pages.role.cannotDelete'
      };
      return errors[errorMessage]
        ? t(errors[errorMessage])
        : errorMessage || t('pages.role.operationFailed');
    },
    [t]
  );

  /** 打开新增弹窗，并清空上次编辑数据及错误信息。 */
  const handleCreate = useCallback(() => {
    setEditingRole(null);
    setFormError('');
    form.resetFields();
    form.setFieldsValue({ is_active: true });
    setFormOpen(true);
  }, [form]);

  /** 打开编辑弹窗；不可编辑角色不会进入编辑流程。 */
  const handleEdit = useCallback(
    (record: RoleInfo) => {
      if (!record.is_editable || record.name === 'admin') return;
      setEditingRole(record);
      setFormError('');
      form.resetFields();
      form.setFieldsValue({
        name: record.name,
        display_name: record.display_name,
        description: record.description,
        is_active: record.is_active
      });
      setFormOpen(true);
    },
    [form]
  );

  /** 查询详情前清空旧记录，避免加载期间展示其他角色的信息。 */
  const handleDetail = useCallback(
    (record: RoleInfo) => {
      mutateDetail(undefined);
      setDetailOpen(true);
      loadDetail(record.id);
    },
    [loadDetail, mutateDetail]
  );

  /** 删除成功后校正页码，避免删除末页最后一条记录后出现空页。 */
  const handleDelete = useCallback(
    async (record: RoleInfo) => {
      if (
        busy ||
        !record.is_deletable ||
        record.name === 'admin' ||
        record.user_count > 0
      )
        return;
      setActionError('');
      try {
        await removeRole(record.id);
        messageApi.success(t('pages.role.deleteSuccess'));
        // 请求成功后按最新筛选总数校正页码，同时保留当前搜索条件。
        refresh();
      } catch (cause) {
        // 删除失败保留原列表，并提供可见的错误信息。
        setActionError(getErrorMessage(cause));
        if (cause instanceof HttpError && cause.status === 409) refresh();
      }
    },
    [busy, getErrorMessage, messageApi, refresh, removeRole, t]
  );

  /** 表单校验通过后提交，失败时保留用户输入以便修正和重试。 */
  const handleSubmit = async (values: RoleCreateBody) => {
    if (saving) return;
    setFormError('');
    setActionError('');
    try {
      await saveRole(values);
      messageApi.success(
        t(editingRole ? 'pages.role.updateSuccess' : 'pages.role.createSuccess')
      );
      setFormOpen(false);
      if (editingRole) refresh();
      else setQueryParams(previous => ({ ...previous, page: 1 }));
    } catch (cause) {
      setFormError(getErrorMessage(cause));
    }
  };

  const columns = useMemo<TableColumnsType<RoleInfo>>(
    () => [
      { title: t('pages.role.id'), key: 'id', dataIndex: 'id', width: 80 },
      {
        title: t('pages.role.name'),
        key: 'name',
        dataIndex: 'name',
        width: 180,
        ellipsis: true
      },
      {
        title: t('common.displayName'),
        key: 'display_name',
        dataIndex: 'display_name',
        width: 180,
        ellipsis: true
      },
      {
        title: t('common.description'),
        key: 'description',
        dataIndex: 'description',
        width: 320,
        ellipsis: true,
        render: (_, record) => record.description?.trim() || '-'
      },
      {
        title: t('common.status'),
        key: 'is_active',
        dataIndex: 'is_active',
        width: 100,
        render: (_, record) => (
          <Tag color={record.is_active ? 'green' : 'default'}>
            {t(record.is_active ? 'pages.role.active' : 'pages.role.inactive')}
          </Tag>
        )
      },
      {
        title: t('pages.role.userCount'),
        key: 'user_count',
        dataIndex: 'user_count',
        width: 120,
        render: (count: number, record) => (
          <Tooltip
            title={
              !canViewUsers
                ? t('pages.role.viewUsersRequiresPermission')
                : undefined
            }
          >
            <Button
              type="link"
              disabled={!canViewUsers || busy}
              onClick={() => setAssociationRole(record)}
            >
              {count}
            </Button>
          </Tooltip>
        )
      },
      {
        title: t('common.actions'),
        key: 'actions',
        width: 310,
        render: (_, record) => (
          <Space size="small">
            <Button type="link" onClick={() => handleDetail(record)}>
              {t('pages.role.detail')}
            </Button>
            <Button
              type="link"
              disabled={busy}
              onClick={() => setPermissionRole(record)}
            >
              {t('pages.role.permissions')}
            </Button>
            {permissions.assignScope && (
              <Button
                type="link"
                disabled={busy}
                onClick={() => setScopeRole(record)}
              >
                {t('pages.role.dataScope')}
              </Button>
            )}
            {permissions.edit && (
              <Tooltip
                title={
                  !record.is_editable || record.name === 'admin'
                    ? t('pages.role.cannotEdit')
                    : undefined
                }
              >
                <Button
                  type="link"
                  disabled={
                    busy || !record.is_editable || record.name === 'admin'
                  }
                  onClick={() => handleEdit(record)}
                >
                  {t('common.edit')}
                </Button>
              </Tooltip>
            )}
            {permissions.delete && (
              <Popconfirm
                title={t('pages.role.deleteConfirm', {
                  name: record.display_name
                })}
                description={t('pages.role.deleteDescription')}
                okText={t('common.delete')}
                cancelText={t('common.cancel')}
                okButtonProps={{ danger: true }}
                disabled={
                  busy ||
                  !record.is_deletable ||
                  record.name === 'admin' ||
                  record.user_count > 0
                }
                onConfirm={() => handleDelete(record)}
              >
                <Tooltip
                  title={
                    !record.is_deletable || record.name === 'admin'
                      ? t('pages.role.cannotDelete')
                      : record.user_count > 0
                        ? t('pages.role.inUse', { count: record.user_count })
                        : undefined
                  }
                >
                  <Button
                    type="link"
                    danger
                    disabled={
                      busy ||
                      !record.is_deletable ||
                      record.name === 'admin' ||
                      record.user_count > 0
                    }
                  >
                    {t('common.delete')}
                  </Button>
                </Tooltip>
              </Popconfirm>
            )}
          </Space>
        )
      }
    ],
    [busy, canViewUsers, handleDelete, handleDetail, handleEdit, permissions, t]
  );

  /** 切换每页数量时回到第一页，避免沿用旧页码导致列表为空。 */
  const handlePageChange = (page: number, nextPageSize: number) => {
    setQueryParams(previous => ({
      ...previous,
      page: nextPageSize === pageSize ? page : 1,
      pageSize: nextPageSize
    }));
  };

  /** HTTP 写入成功后统一同步有效权限，此处更新列表和弹窗。 */
  const handlePermissionsSaved = () => {
    setPermissionRole(null);
    refresh();
  };

  return (
    <Flex gap="middle" vertical>
      {messageContextHolder}
      <QueryForm<Omit<RoleQueryParams, keyof PageBaseParams>>
        fields={fields}
        isFetching={loading}
        onQuery={values => setQueryParams({ ...values, page: 1, pageSize })}
        onReset={() => setQueryParams({ ...DEFAULT_PAGE_PARAMS })}
      />
      {(error || actionError) && (
        <Alert
          type="error"
          showIcon
          title={
            error ? t('pages.role.loadFailed') : t('pages.role.operationFailed')
          }
          description={actionError || error?.message}
          action={
            <Button
              onClick={() => {
                setActionError('');
                refresh();
              }}
              loading={loading}
            >
              {t('common.retry')}
            </Button>
          }
        />
      )}
      {/* 查询失败时清空展示，避免将上一页数据误认为当前页结果。 */}
      <TableCard<RoleInfo>
        key={i18n.language}
        tableCardTitle={t('pages.role.title')}
        data={error ? [] : (data?.items ?? [])}
        columns={columns}
        isFetching={loading}
        refreshHandle={refresh}
        createHandle={permissions.create ? handleCreate : undefined}
        createDisabled={busy}
        tableProps={{
          rowKey: 'id',
          scroll: { x: 'max-content' },
          locale: { emptyText: t('pages.role.empty') },
          pagination: {
            current,
            pageSize,
            total: data?.total ?? 0,
            disabled: loading || busy,
            showSizeChanger: true,
            showQuickJumper: true,
            pageSizeOptions: [10, 20, 50, 100],
            showTotal: (total, range) =>
              t('pages.role.total', { start: range[0], end: range[1], total }),
            onChange: handlePageChange
          }
        }}
      />
      <RoleForm
        form={form}
        open={formOpen}
        role={editingRole}
        loading={saving}
        error={formError}
        onSubmit={handleSubmit}
        onCancel={() => setFormOpen(false)}
      />
      <RoleDetail
        open={detailOpen}
        role={detail}
        loading={detailLoading}
        error={detailError ? getErrorMessage(detailError) : ''}
        onRetry={refreshDetail}
        canViewUsers={canViewUsers}
        onViewUsers={() => {
          if (!detail) return;
          setAssociationRole(detail);
          setDetailOpen(false);
        }}
        onClose={() => {
          cancelDetail();
          setDetailOpen(false);
          mutateDetail(undefined);
        }}
      />
      {permissionRole && (
        <RolePermissionForm
          role={permissionRole}
          canEdit={permissions.assign}
          onCancel={() => setPermissionRole(null)}
          onSuccess={handlePermissionsSaved}
        />
      )}
      {scopeRole && (
        <RoleDataScopeForm
          role={scopeRole}
          canEdit={permissions.assignScope}
          onCancel={() => setScopeRole(null)}
          onSuccess={() => {
            setScopeRole(null);
            refresh();
          }}
        />
      )}
      {associationRole && (
        <RoleUsers
          role={associationRole}
          onClose={() => {
            setAssociationRole(null);
            refresh();
          }}
          onChanged={refresh}
        />
      )}
    </Flex>
  );
};

export default Role;

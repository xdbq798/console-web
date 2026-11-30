import { deleteUserByUserId, getUserList } from '@/api/user';
import QueryForm, {
  FieldType,
  type QueryFormField
} from '@/components/QueryForm';
import TableCard from '@/components/TableCard';
import UserForm from '@/components/UserForm';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { saveUserInfoByAmount, selectUser } from '@/store/user/userSlice';
import { hasCapability } from '@/utils/permissions';
import type { PageBaseParams } from '@/types/common';
import type { UserDetail, UserListItem, UserQueryParams } from '@/types/user';
import { useRequest } from 'ahooks';
import type { TableColumnsType } from 'antd';
import { message } from '@/utils/antd-global';
import { Alert, Button, Flex, Popconfirm, Space, Tag } from 'antd';
import type { FC } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import UserDeptForm from './components/UserDeptForm';
import UserRoleForm from './components/UserRoleForm';

/**
 * 用户列表列配置，保持引用稳定以保留表格的列设置。
 */
const baseColumns: TableColumnsType<UserListItem> = [
  { title: '用户 ID', key: 'id', dataIndex: 'id', width: 100 },
  { title: '姓名', key: 'name', dataIndex: 'name', ellipsis: true },
  { title: '邮箱', key: 'email', dataIndex: 'email', ellipsis: true },
  {
    title: '部门',
    key: 'dept_name',
    dataIndex: 'dept_name',
    ellipsis: true,
    render: (deptName: UserListItem['dept_name']) => deptName || '总部'
  },
  {
    title: '描述',
    key: 'description',
    dataIndex: 'description',
    ellipsis: true,
    render: (description: UserListItem['description']) => description || '-'
  },
  {
    title: '状态',
    key: 'is_active',
    dataIndex: 'is_active',
    width: 100,
    render: (isActive: boolean) => (
      <Tag color={isActive ? 'success' : 'error'}>
        {isActive ? '启用' : '禁用'}
      </Tag>
    )
  }
];

/**
 * 用户管理页面，支持用户 CRUD、角色设置及服务端分页。
 */
const UserPage: FC = () => {
  const { t } = useTranslation();
  const { userInfo } = useAppSelector(selectUser);
  const dispatch = useAppDispatch();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserListItem>();
  const [roleUser, setRoleUser] = useState<UserListItem>();
  const [deptUser, setDeptUser] = useState<UserListItem>();
  const [pagination, setPagination] = useState<UserQueryParams>({
    page: 1,
    pageSize: 10
  });

  // 分页变化时重新请求；useRequest 负责忽略过期响应及组件卸载后的更新。
  const { data, loading, error, refresh } = useRequest(
    () => getUserList(pagination),
    {
      refreshDeps: [pagination],
      onSuccess: result => {
        // 刷新后总页数可能减少，超出范围时重新加载最后一个有效页。
        const lastPage = Math.max(1, result.total_pages);
        if (pagination.page > lastPage) {
          setPagination(previous => ({ ...previous, page: lastPage }));
        }
      }
    }
  );

  const fields = useMemo<QueryFormField[]>(
    () => [
      ...[
        { name: 'name', label: 'common.name', maxLength: 128 },
        { name: 'email', label: 'common.email', maxLength: 256 }
      ].map(({ name, label, maxLength }) => ({
        type: FieldType.input,
        formItem: { name, label: t(label) },
        filed: {
          allowClear: true,
          maxLength,
          placeholder: t('com.query.form.inputPlaceholder', {
            label: t(label)
          })
        }
      })),
      {
        type: FieldType.select,
        formItem: { name: 'is_active', label: t('common.status') },
        filed: {
          allowClear: true,
          placeholder: t('com.query.form.all'),
          options: [
            { value: 'true', label: t('pages.role.active') },
            { value: 'false', label: t('pages.role.inactive') }
          ]
        }
      }
    ],
    [t]
  );

  const {
    loading: deleting,
    error: deleteError,
    params: deleteParams,
    runAsync: removeUser
  } = useRequest(deleteUserByUserId, {
    manual: true,
    onSuccess: () => {
      message.success('用户删除成功');
      refresh();
    }
  });

  /** 根据当前用户角色及接口权限控制写操作入口，后端执行最终鉴权。 */
  const hasPermission = useCallback(
    (action: string) => hasCapability(userInfo, `api:user:${action}`),
    [userInfo]
  );

  const handleCreate = () => {
    setEditingUser(undefined);
    setIsFormOpen(true);
  };

  const handleEdit = useCallback((user: UserListItem) => {
    setEditingUser(user);
    setIsFormOpen(true);
  }, []);

  /** 保存完成后刷新列表；编辑当前用户时同步页面顶部的个人信息。 */
  const handleSaved = (user: UserDetail) => {
    if (userInfo?.id === user.id) {
      dispatch(
        saveUserInfoByAmount({
          ...userInfo,
          ...user,
          description: user.description || ''
        })
      );
    }
    message.success(editingUser ? '用户更新成功' : '用户新增成功');
    setIsFormOpen(false);
    refresh();
  };

  // 保持列引用稳定，沿用 TableCard 的列展示及排序设置。
  const columns = useMemo<TableColumnsType<UserListItem>>(
    () => [
      ...baseColumns,
      {
        title: '操作',
        key: 'action',
        width: 400,
        render: (_, record) => (
          <Space>
            <Link to={`/admin/user/${record.id}`}>详情</Link>
            <Button
              type="link"
              disabled={deleting}
              onClick={() => setRoleUser(record)}
            >
              设置角色
            </Button>
            {hasPermission('update-dept') && (
              <Button
                type="link"
                disabled={deleting}
                onClick={() => setDeptUser(record)}
              >
                更新部门
              </Button>
            )}
            {hasPermission('update') && (
              <Button
                type="link"
                disabled={!record.is_editable || deleting}
                onClick={() => handleEdit(record)}
              >
                编辑
              </Button>
            )}
            {hasPermission('delete') && (
              <Popconfirm
                title={`确定删除用户“${record.name}”吗？`}
                description="删除后无法恢复，请确认。"
                okText="删除"
                cancelText="取消"
                disabled={
                  !record.is_deletable || record.id === userInfo?.id || deleting
                }
                onConfirm={() => removeUser(record.id).catch(() => undefined)}
              >
                <Button
                  type="link"
                  danger
                  loading={deleting && deleteParams[0] === record.id}
                  disabled={
                    !record.is_deletable ||
                    record.id === userInfo?.id ||
                    deleting
                  }
                >
                  删除
                </Button>
              </Popconfirm>
            )}
          </Space>
        )
      }
    ],
    [
      hasPermission,
      handleEdit,
      deleting,
      deleteParams,
      removeUser,
      userInfo?.id
    ]
  );

  /**
   * 更新分页参数；调整每页数量时回到第一页。
   *
   * @param page - 目标页码，从 1 开始。
   * @param pageSize - 每页展示的用户数量。
   */
  const handlePageChange = (page: number, pageSize: number) => {
    setPagination(previous => ({
      ...previous,
      page: pageSize === previous.pageSize ? page : 1,
      pageSize
    }));
  };

  return (
    <Flex gap="middle" vertical>
      <QueryForm<Omit<UserQueryParams, keyof PageBaseParams>>
        fields={fields}
        isFetching={loading}
        onQuery={values =>
          setPagination({ ...values, page: 1, pageSize: pagination.pageSize })
        }
        onReset={() => setPagination({ page: 1, pageSize: 10 })}
      />
      {deleteError && (
        <Alert
          type="error"
          showIcon
          title="删除用户失败，请重试"
          description={deleteError.message}
        />
      )}
      {error && (
        <Alert
          type="error"
          showIcon
          title="获取用户列表失败，请点击刷新重试"
          description={error.message}
        />
      )}
      <TableCard<UserListItem>
        tableCardTitle="用户列表"
        data={error ? [] : data?.items || []}
        columns={columns}
        isFetching={loading}
        refreshHandle={refresh}
        createHandle={hasPermission('create') ? handleCreate : undefined}
        tableProps={{
          rowKey: 'id',
          scroll: { x: 'max-content' },
          locale: { emptyText: error ? '用户列表加载失败' : '暂无用户' },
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
      {isFormOpen && (
        <UserForm
          user={editingUser}
          onSaved={handleSaved}
          onCancel={() => setIsFormOpen(false)}
        />
      )}
      {roleUser && (
        <UserRoleForm
          user={roleUser}
          currentUserId={userInfo?.id}
          canEdit={hasPermission('assign-role')}
          onCancel={() => setRoleUser(undefined)}
          onSuccess={() => {
            setRoleUser(undefined);
            message.success('用户角色设置成功');
            refresh();
          }}
        />
      )}
      {deptUser && (
        <UserDeptForm
          user={deptUser}
          onCancel={() => setDeptUser(undefined)}
          onSuccess={() => {
            setDeptUser(undefined);
            message.success('用户部门更新成功');
            refresh();
          }}
        />
      )}
    </Flex>
  );
};

export default UserPage;

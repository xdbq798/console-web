import { getRoleUsers } from '@/api/role';
import { useTableSize } from '@/hooks/useTableSize';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/user/userSlice';
import type { RoleInfo } from '@/types/role';
import type { UserListItem } from '@/types/user';
import { hasCapability } from '@/utils/permissions';
import { useRequest } from 'ahooks';
import { Alert, Button, Flex, Modal, Table, type TableColumnsType } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import UserRoleForm from './UserRoleForm';

interface RoleUsersProps {
  role: RoleInfo;
  onClose: () => void;
  onChanged: () => void;
}

/** 逐个调整关联用户的角色，沿用当前账号、基础角色及授权范围保护。 */
export default function RoleUsers({
  role,
  onClose,
  onChanged
}: RoleUsersProps) {
  const { tableSize } = useTableSize();
  const { t } = useTranslation();
  const { userInfo } = useAppSelector(selectUser);
  const [params, setParams] = useState({ page: 1, pageSize: 10 });
  const [selectedUser, setSelectedUser] = useState<UserListItem | null>(null);
  const { data, loading, error, refresh } = useRequest(
    () => getRoleUsers(role.id, params),
    {
      refreshDeps: [params],
      onSuccess: result => {
        const lastPage = Math.max(1, result.total_pages);
        if (params.page > lastPage)
          setParams(previous => ({ ...previous, page: lastPage }));
      }
    }
  );
  const canAssign = hasCapability(userInfo, 'api:user:assign-role');
  const columns: TableColumnsType<UserListItem> = [
    {
      title: t('pages.role.linkedUserName'),
      dataIndex: 'name',
      ellipsis: true
    },
    {
      title: t('common.email'),
      dataIndex: 'email',
      ellipsis: true
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 140,
      render: (_, user) => (
        <Button type="link" onClick={() => setSelectedUser(user)}>
          {t('pages.role.setUserRoles')}
        </Button>
      )
    }
  ];
  return (
    <>
      <Modal
        open={!selectedUser}
        width={760}
        title={t('pages.role.linkedUsersTitle', { name: role.display_name })}
        onCancel={onClose}
        footer={<Button onClick={onClose}>{t('common.cancel')}</Button>}
      >
        <Flex vertical gap="middle">
          <Alert
            type={data?.total ? 'warning' : 'info'}
            showIcon
            title={t('pages.role.unlinkHint')}
            description={t('pages.role.linkedUsersTotal', {
              count: data?.total ?? role.user_count
            })}
          />
          {error && (
            <Alert
              type="error"
              showIcon
              title={error.message}
              action={<Button onClick={refresh}>{t('common.retry')}</Button>}
            />
          )}
          <Table<UserListItem>
            rowKey="id"
            size={tableSize}
            columns={columns}
            loading={loading}
            dataSource={error ? [] : (data?.items ?? [])}
            pagination={{
              current: params.page,
              pageSize: params.pageSize,
              total: data?.total ?? 0,
              showSizeChanger: true,
              onChange: (page, pageSize) => setParams({ page, pageSize })
            }}
          />
        </Flex>
      </Modal>
      {selectedUser && (
        <UserRoleForm
          user={selectedUser}
          canEdit={canAssign}
          currentUserId={userInfo?.id}
          onCancel={() => setSelectedUser(null)}
          onSuccess={() => {
            setSelectedUser(null);
            refresh();
            onChanged();
          }}
        />
      )}
    </>
  );
}

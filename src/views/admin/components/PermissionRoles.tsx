import { getPermissionRoles } from '@/api/permission';
import { useTableSize } from '@/hooks/useTableSize';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/user/userSlice';
import type { PermissionInfo } from '@/types/permission';
import type { RoleInfo } from '@/types/role';
import { hasCapability } from '@/utils/permissions';
import { useRequest } from 'ahooks';
import { Alert, Button, Flex, Modal, Table, type TableColumnsType } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import RolePermissionForm from './RolePermissionForm';

interface PermissionRolesProps {
  permission: PermissionInfo;
  onClose: () => void;
  onChanged: () => void;
}

/** 从权限引用列表进入现有角色权限设置，保留其保护和授权范围校验。 */
export default function PermissionRoles({
  permission,
  onClose,
  onChanged
}: PermissionRolesProps) {
  const { tableSize } = useTableSize();
  const { t } = useTranslation();
  const { userInfo } = useAppSelector(selectUser);
  const [params, setParams] = useState({ page: 1, pageSize: 10 });
  const [selectedRole, setSelectedRole] = useState<RoleInfo | null>(null);
  const { data, loading, error, refresh } = useRequest(
    () => getPermissionRoles(permission.id, params),
    {
      refreshDeps: [params],
      onSuccess: result => {
        const lastPage = Math.max(1, result.total_pages);
        if (params.page > lastPage)
          setParams(previous => ({ ...previous, page: lastPage }));
      }
    }
  );
  const canAssign = hasCapability(userInfo, 'api:role:assign-permission');
  const columns: TableColumnsType<RoleInfo> = [
    { title: t('pages.role.name'), dataIndex: 'name', ellipsis: true },
    {
      title: t('common.displayName'),
      dataIndex: 'display_name',
      ellipsis: true
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 140,
      render: (_, role) => (
        <Button type="link" onClick={() => setSelectedRole(role)}>
          {t('pages.role.permissions')}
        </Button>
      )
    }
  ];
  return (
    <>
      <Modal
        open={!selectedRole}
        width={760}
        title={t('pages.permission.linkedRolesTitle', {
          name: permission.display_name
        })}
        onCancel={onClose}
        footer={<Button onClick={onClose}>{t('common.close')}</Button>}
      >
        <Flex vertical gap="middle">
          <Alert
            type={data?.total ? 'warning' : 'info'}
            showIcon
            title={t('pages.permission.unlinkHint')}
            description={t('pages.permission.linkedRolesTotal', {
              count: data?.total ?? permission.role_count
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
          <Table<RoleInfo>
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
      {selectedRole && (
        <RolePermissionForm
          role={selectedRole}
          canEdit={canAssign}
          onCancel={() => setSelectedRole(null)}
          onSuccess={() => {
            setSelectedRole(null);
            refresh();
            onChanged();
          }}
        />
      )}
    </>
  );
}

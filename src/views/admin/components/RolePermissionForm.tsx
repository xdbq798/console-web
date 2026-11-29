import { getRolePermissionOptions, updateRolePermissions } from '@/api/role';
import { useTableSize } from '@/hooks/useTableSize';
import type { PermissionIdType } from '@/types/common';
import type { PermissionInfo } from '@/types/permission';
import type { RoleInfo } from '@/types/role';
import { useRequest } from 'ahooks';
import {
  Alert,
  Button,
  Flex,
  Input,
  message,
  Modal,
  Space,
  Table,
  Tag,
  Typography,
  type TableColumnsType
} from 'antd';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface RolePermissionFormProps {
  /** 目标角色；每次打开由父组件重新挂载，重新读取服务端状态。 */
  role: RoleInfo;
  /** 当前登录用户是否具有角色授权权限。 */
  canEdit: boolean;
  onCancel: () => void;
  /** 保存成功后关闭弹窗，并刷新角色列表。 */
  onSuccess: () => void;
}

/** 角色权限设置弹窗，支持回显、搜索、跨页选择和一次保存完整权限集合。 */
const RolePermissionForm: React.FC<RolePermissionFormProps> = ({
  role,
  canEdit,
  onCancel,
  onSuccess
}) => {
  const { t } = useTranslation();
  const { tableSize } = useTableSize();
  const [messageApi, contextHolder] = message.useMessage();
  const [keyword, setKeyword] = useState('');
  const [selectedIds, setSelectedIds] = useState<PermissionIdType[]>([]);
  const [saveError, setSaveError] = useState('');
  const { data, loading, error, refresh } = useRequest(
    () => getRolePermissionOptions(role.id),
    {
      onSuccess: result => {
        setSelectedIds(result.permission_ids);
        setSaveError('');
      }
    }
  );
  const { loading: saving, runAsync: savePermissions } = useRequest(
    updateRolePermissions,
    { manual: true }
  );
  const latestRole = data?.role ?? role;
  const protectedRole = !latestRole.is_editable || latestRole.name === 'admin';
  const editable = canEdit && !protectedRole && Boolean(data?.editable);
  const ready = Boolean(data && !loading && !error);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const hasChanges = Boolean(
    data &&
    (selectedIds.length !== data.permission_ids.length ||
      data.permission_ids.some(id => !selectedSet.has(id)))
  );
  const filteredPermissions = useMemo(() => {
    const query = keyword.trim().toLowerCase();
    return (data?.permissions ?? []).filter(
      permission =>
        (editable || selectedSet.has(permission.id)) &&
        (!query ||
          [
            permission.name,
            permission.display_name,
            permission.description
          ].some(value => value?.toLowerCase().includes(query)))
    );
  }, [data, editable, keyword, selectedSet]);
  const columns = useMemo<TableColumnsType<PermissionInfo>>(
    () => [
      {
        title: t('pages.permission.name'),
        dataIndex: 'name',
        width: 240,
        ellipsis: true
      },
      {
        title: t('common.displayName'),
        dataIndex: 'display_name',
        width: 200,
        ellipsis: true
      },
      {
        title: t('common.description'),
        dataIndex: 'description',
        render: value => value || '-'
      }
    ],
    [t]
  );

  /** 提交完整选择，失败保留当前勾选；成功后由父组件刷新页面数据。 */
  const handleSave = async () => {
    if (!editable || !ready || !hasChanges || saving) return;
    setSaveError('');
    try {
      await savePermissions(role.id, { permission_ids: selectedIds });
    } catch (cause) {
      const errorMessage = cause instanceof Error ? cause.message : '';
      const errorKeys: Record<string, string> = {
        'Role not found': 'pages.role.notFound',
        'Role permissions cannot be changed': 'pages.role.permissionsProtected',
        'Permission not found': 'pages.role.permissionNotFound',
        'Role permissions changed, please retry':
          'pages.role.permissionsConflict'
      };
      setSaveError(
        errorKeys[errorMessage]
          ? t(errorKeys[errorMessage])
          : errorMessage || t('pages.role.permissionsSaveFailed')
      );
      return;
    }
    messageApi.success(t('pages.role.permissionsSaveSuccess'));
    onSuccess();
  };

  return (
    <Modal
      open
      width={880}
      title={t('pages.role.permissionsTitle', {
        name: latestRole.display_name
      })}
      closable={!saving}
      keyboard={!saving}
      maskClosable={false}
      onCancel={onCancel}
      footer={
        <Space>
          <Button disabled={saving} onClick={onCancel}>
            {t(editable ? 'common.cancel' : 'common.close')}
          </Button>
          {editable && (
            <Button
              type="primary"
              loading={saving}
              disabled={!ready || !hasChanges}
              onClick={handleSave}
            >
              {t('common.save')}
            </Button>
          )}
        </Space>
      }
    >
      {contextHolder}
      <Flex vertical gap="middle">
        <Alert
          type="info"
          showIcon
          title={t(
            protectedRole
              ? 'pages.role.permissionsProtected'
              : !canEdit || (ready && !data?.editable)
                ? 'pages.role.permissionsReadOnly'
                : 'pages.role.permissionsHint'
          )}
        />
        {error && (
          <Alert
            type="error"
            showIcon
            title={t('pages.role.permissionsLoadFailed')}
            description={error.message}
            action={
              <Button loading={loading} onClick={refresh}>
                {t('common.retry')}
              </Button>
            }
          />
        )}
        {saveError && (
          <Alert
            type="error"
            showIcon
            title={t('pages.role.permissionsSaveFailed')}
            description={saveError}
          />
        )}
        {ready && (
          <>
            <Flex justify="space-between" align="center">
              <Typography.Text>
                {t('pages.role.permissionsSelected', {
                  count: selectedIds.length,
                  total: data?.permissions.length ?? 0
                })}
              </Typography.Text>
              {editable && (
                <Button
                  disabled={saving || selectedIds.length === 0}
                  onClick={() => setSelectedIds([])}
                >
                  {t('pages.role.permissionsClear')}
                </Button>
              )}
            </Flex>
            {selectedIds.length > 0 && (
              <Flex
                gap="small"
                wrap
                style={{ maxHeight: 96, overflow: 'auto' }}
              >
                {data?.permissions
                  .filter(item => selectedSet.has(item.id))
                  .map(item => (
                    <Tag
                      key={item.id}
                      title={item.name}
                      closable={editable && !saving}
                      onClose={() =>
                        setSelectedIds(ids => ids.filter(id => id !== item.id))
                      }
                    >
                      {item.display_name}
                    </Tag>
                  ))}
              </Flex>
            )}
            {editable && selectedIds.length === 0 && (
              <Alert
                type="warning"
                showIcon
                title={t('pages.role.permissionsEmptyHint')}
              />
            )}
          </>
        )}
        <Input
          allowClear
          aria-label={t('pages.role.permissionsSearch')}
          placeholder={t('pages.role.permissionsSearch')}
          value={keyword}
          disabled={!ready || saving}
          onChange={event => setKeyword(event.target.value)}
        />
        <Table<PermissionInfo>
          rowKey="id"
          size={tableSize}
          columns={columns}
          dataSource={ready ? filteredPermissions : []}
          loading={loading}
          scroll={{ x: 700, y: 300 }}
          locale={{ emptyText: t('pages.role.permissionsEmpty') }}
          rowSelection={
            editable
              ? {
                  selectedRowKeys: selectedIds,
                  // 搜索或翻页时保留未展示记录的选择，避免无意取消关联。
                  preserveSelectedRowKeys: true,
                  onChange: keys => setSelectedIds(keys.map(Number)),
                  getCheckboxProps: permission => ({
                    disabled:
                      !ready ||
                      saving ||
                      !data?.grantable_permission_ids.includes(permission.id)
                  })
                }
              : undefined
          }
          pagination={{
            pageSize: 10,
            hideOnSinglePage: true,
            showSizeChanger: false,
            disabled: saving,
            showTotal: total => t('pages.role.permissionsTotal', { total })
          }}
        />
      </Flex>
    </Modal>
  );
};

export default RolePermissionForm;

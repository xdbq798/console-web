import { getUserRoleOptions, updateUserRoles } from '@/api/user';
import { useTableSize } from '@/hooks/useTableSize';
import type { RoleInfo } from '@/types/role';
import type { UserListItem } from '@/types/user';
import { useRequest } from 'ahooks';
import {
  Alert,
  Button,
  Flex,
  Input,
  Modal,
  Space,
  Table,
  Tag,
  Typography,
  type TableColumnsType
} from 'antd';
import { useMemo, useState } from 'react';

interface UserRoleFormProps {
  /** 目标用户，每次打开弹窗重新读取最新角色及保护标记。 */
  user: UserListItem;
  /** 操作者具有独立的用户角色分配权限时允许设置。 */
  canEdit: boolean;
  currentUserId?: number;
  onCancel: () => void;
  onSuccess: () => void;
}

/** 用户角色设置弹窗，支持关联回显、搜索、多选及整体保存。 */
const UserRoleForm = ({
  user,
  canEdit,
  currentUserId,
  onCancel,
  onSuccess
}: UserRoleFormProps) => {
  const { tableSize } = useTableSize();
  const [keyword, setKeyword] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const { data, loading, error, refresh } = useRequest(
    () => getUserRoleOptions(user.id),
    {
      onSuccess: result =>
        setSelectedIds(result.user.roles.map(role => role.id))
    }
  );
  const {
    loading: saving,
    error: saveError,
    runAsync: saveRoles
  } = useRequest(updateUserRoles, { manual: true });
  const latestUser = data?.user ?? user;
  const isCurrentUser = latestUser.id === currentUserId;
  const editable = canEdit && latestUser.is_editable && !isCurrentUser;
  const ready = Boolean(data && !loading && !error);
  const originalIds = useMemo(
    () => new Set(data?.user.roles.map(role => role.id) ?? []),
    [data]
  );
  const fixedIds = useMemo(
    () =>
      new Set(
        data?.user.roles
          .filter(
            role =>
              ['user', 'normal'].includes(role.name) ||
              !data.grantable_role_ids.includes(role.id)
          )
          .map(role => role.id) ?? []
      ),
    [data]
  );
  const knownRoles = useMemo(
    () =>
      new Map(
        [...(data?.user.roles ?? []), ...(data?.roles ?? [])].map(
          role => [Number(role.id), role] as const
        )
      ),
    [data]
  );
  const hasChanges =
    selectedIds.length !== originalIds.size ||
    selectedIds.some(id => !originalIds.has(id));
  const filteredRoles = useMemo(() => {
    const query = keyword.trim().toLowerCase();
    return (data?.roles ?? []).filter(
      role =>
        !query ||
        [role.name, role.display_name, role.description].some(value =>
          value?.toLowerCase().includes(query)
        )
    );
  }, [data, keyword]);
  const columns = useMemo<TableColumnsType<RoleInfo>>(
    () => [
      { title: '角色标识', dataIndex: 'name', width: 160, ellipsis: true },
      {
        title: '角色名称',
        dataIndex: 'display_name',
        width: 180,
        ellipsis: true
      },
      {
        title: '描述',
        dataIndex: 'description',
        render: (value: RoleInfo['description']) => value || '-'
      },
      {
        title: '状态',
        key: 'status',
        width: 130,
        render: (_, role) => (
          <Space direction="vertical" size={0}>
            <Tag color={role.is_active ? 'success' : 'error'}>
              {role.is_active ? '启用' : '停用'}
            </Tag>
            {fixedIds.has(Number(role.id)) && (
              <Tag>
                {['user', 'normal'].includes(role.name)
                  ? '基础角色'
                  : '不可取消'}
              </Tag>
            )}
          </Space>
        )
      }
    ],
    [fixedIds]
  );

  /** 一次提交完整角色集合，失败保留当前选择，允许修正后重试。 */
  const handleSave = async () => {
    if (!editable || !ready || !hasChanges || saving) return;
    try {
      await saveRoles(user.id, { role_ids: selectedIds });
    } catch {
      return;
    }
    onSuccess();
  };

  return (
    <Modal
      open
      width={820}
      title={`设置角色：${latestUser.name}`}
      closable={!saving}
      keyboard={!saving}
      maskClosable={false}
      onCancel={onCancel}
      footer={
        <Space>
          <Button disabled={saving} onClick={onCancel}>
            {editable ? '取消' : '关闭'}
          </Button>
          {editable && (
            <Button
              type="primary"
              loading={saving}
              disabled={!ready || !hasChanges}
              onClick={handleSave}
            >
              保存
            </Button>
          )}
        </Space>
      }
    >
      <Flex vertical gap="middle">
        <Alert
          type="info"
          showIcon
          title={
            !latestUser.is_editable
              ? '该账号受到保护，角色仅可查看'
              : isCurrentUser
                ? '当前登录账号的角色仅可查看'
                : !canEdit
                  ? '设置角色需要角色分配权限，当前仅可查看'
                  : '勾选角色建立关联，取消勾选移除关联，保存后生效'
          }
          description={
            editable
              ? '只能分配自身权限范围内的角色；基础角色及超出范围的已有角色必须保留。'
              : undefined
          }
        />
        {error && (
          <Alert
            type="error"
            showIcon
            title="获取用户角色失败"
            description={error.message}
            action={
              <Button loading={loading} onClick={refresh}>
                重试
              </Button>
            }
          />
        )}
        {saveError && (
          <Alert
            type="error"
            showIcon
            title="保存角色失败，请修改后重试"
            description={saveError.message}
          />
        )}
        <Typography.Text>
          {loading
            ? '正在加载用户角色…'
            : `已选择 ${selectedIds.length} 个角色`}
        </Typography.Text>
        {ready && (
          <Flex gap="small" wrap>
            {selectedIds.length === 0 ? (
              <Typography.Text type="secondary">暂无关联角色</Typography.Text>
            ) : (
              selectedIds.map(id => (
                <Tag
                  key={id}
                  closable={editable && !saving && !fixedIds.has(id)}
                  onClose={() =>
                    setSelectedIds(ids => ids.filter(value => value !== id))
                  }
                >
                  {knownRoles.get(id)?.display_name ||
                    knownRoles.get(id)?.name ||
                    `角色 ${id}`}
                </Tag>
              ))
            )}
          </Flex>
        )}
        {editable && (
          <>
            <Input
              allowClear
              aria-label="搜索角色"
              placeholder="搜索角色标识、名称或描述"
              value={keyword}
              disabled={!ready || saving}
              onChange={event => setKeyword(event.target.value)}
            />
            <Table<RoleInfo>
              rowKey={role => Number(role.id)}
              columns={columns}
              dataSource={ready ? filteredRoles : []}
              loading={loading}
              size={tableSize}
              scroll={{ x: 650, y: 320 }}
              locale={{ emptyText: '暂无符合条件的角色' }}
              rowSelection={{
                selectedRowKeys: selectedIds,
                // 搜索和翻页时保留未展示的选择，基础角色始终保留。
                preserveSelectedRowKeys: true,
                onChange: keys =>
                  setSelectedIds(
                    Array.from(new Set([...fixedIds, ...keys.map(Number)]))
                  ),
                getCheckboxProps: role => ({
                  disabled:
                    !ready ||
                    saving ||
                    fixedIds.has(Number(role.id)) ||
                    !data?.grantable_role_ids.includes(Number(role.id)) ||
                    (!role.is_active && !originalIds.has(Number(role.id)))
                })
              }}
              pagination={{
                pageSize: 10,
                hideOnSinglePage: true,
                showSizeChanger: false,
                disabled: saving,
                showTotal: total => `共 ${total} 个角色`
              }}
            />
          </>
        )}
      </Flex>
    </Modal>
  );
};

export default UserRoleForm;

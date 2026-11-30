import { getDepartmentTree } from '@/api/department';
import { updateUserDept } from '@/api/user';
import type { DepartmentTreeNode } from '@/types/department';
import type { UserListItem } from '@/types/user';
import { useRequest } from 'ahooks';
import {
  Alert,
  Button,
  Flex,
  Modal,
  Space,
  TreeSelect,
  Typography
} from 'antd';
import type { DataNode } from 'antd/es/tree';
import { useMemo, useState } from 'react';

interface UserDeptFormProps {
  /** 目标用户，部门回显取当前列表行数据。 */
  user: UserListItem;
  onCancel: () => void;
  onSuccess: () => void;
}

/** 部门树节点转换为 TreeSelect 数据结构，停用部门不可选。 */
const toTreeData = (nodes: DepartmentTreeNode[]): DataNode[] =>
  nodes.map(node => ({
    key: node.id,
    value: node.id,
    title: node.name,
    disabled: !node.is_active,
    children: node.children?.length ? toTreeData(node.children) : undefined
  }));

/** 用户部门调整弹窗，从部门树中选择新的归属部门。 */
const UserDeptForm = ({ user, onCancel, onSuccess }: UserDeptFormProps) => {
  const [deptId, setDeptId] = useState<number | undefined>(
    user.dept_id ?? undefined
  );
  const { data, loading, error } = useRequest(() => getDepartmentTree());
  const {
    loading: saving,
    error: saveError,
    runAsync: saveDept
  } = useRequest(() => updateUserDept(user.id, deptId!), { manual: true });
  const treeData = useMemo(() => (data ? toTreeData(data) : []), [data]);
  const hasChanges = deptId !== undefined && deptId !== user.dept_id;

  const handleSave = async () => {
    if (deptId === undefined || !hasChanges || saving) return;
    try {
      await saveDept();
    } catch {
      return;
    }
    onSuccess();
  };

  return (
    <Modal
      open
      width={480}
      title={`更新部门：${user.name}`}
      closable={!saving}
      keyboard={!saving}
      maskClosable={false}
      onCancel={onCancel}
      footer={
        <Space>
          <Button disabled={saving} onClick={onCancel}>
            取消
          </Button>
          <Button
            type="primary"
            loading={saving}
            disabled={loading || !hasChanges}
            onClick={handleSave}
          >
            保存
          </Button>
        </Space>
      }
    >
      <Flex vertical gap="middle">
        {error && (
          <Alert
            type="error"
            showIcon
            title="获取部门树失败"
            description={error.message}
          />
        )}
        {saveError && (
          <Alert
            type="error"
            showIcon
            title="保存部门失败，请重试"
            description={saveError.message}
          />
        )}
        <Typography.Text>
          当前部门：{user.dept_name || '总部'}
          ，调整后立即生效（数据权限随之变化）。
        </Typography.Text>
        <TreeSelect
          aria-label="选择部门"
          placeholder={loading ? '正在加载部门树…' : '请选择部门'}
          value={deptId}
          treeData={treeData}
          loading={loading}
          disabled={loading || saving}
          allowClear={false}
          showSearch
          treeNodeFilterProp="title"
          style={{ width: '100%' }}
          onChange={value => setDeptId(value as number | undefined)}
        />
      </Flex>
    </Modal>
  );
};

export default UserDeptForm;

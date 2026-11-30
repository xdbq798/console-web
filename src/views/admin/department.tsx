import {
  createDepartment,
  deleteDepartment,
  getDepartmentTree,
  updateDepartment
} from '@/api/department';
import type { DepartmentTreeNode } from '@/types/department';
import { hasCapability } from '@/utils/permissions';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/user/userSlice';
import type { DataNode } from 'antd/es/tree';
import { useRequest } from 'ahooks';
import {
  Alert,
  Button,
  Card,
  Flex,
  Form,
  Input,
  message,
  Modal,
  Popconfirm,
  Space,
  Switch,
  Tag,
  Tooltip,
  Tree,
  Typography
} from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HttpError } from '@/utils/http';

interface DepartmentFormValues {
  name: string;
  is_active: boolean;
}

/** 编辑弹窗状态：parent 为空表示新建根部门。 */
interface DepartmentFormState {
  open: boolean;
  parent: DepartmentTreeNode | null;
  editing: DepartmentTreeNode | null;
}

/** 部门管理页面：物化路径树的新增、编辑、移动与删除。 */
const Department: React.FC = () => {
  const { t } = useTranslation();
  const { userInfo } = useAppSelector(selectUser);
  const [messageApi, messageContextHolder] = message.useMessage();
  const [form] = Form.useForm<DepartmentFormValues>();
  const [formState, setFormState] = useState<DepartmentFormState>({
    open: false,
    parent: null,
    editing: null
  });
  const [formError, setFormError] = useState('');
  const [expandedKeys, setExpandedKeys] = useState<React.Key[]>([]);

  const can = (action: string) =>
    hasCapability(userInfo, `api:department:${action}`);
  const permissions = useMemo(
    () => ({
      create: can('create'),
      edit: can('update'),
      delete: can('delete')
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userInfo]
  );

  const { data, loading, error, refresh } = useRequest(() =>
    getDepartmentTree()
  );

  /** 展开前两级，避免首次进入看不到结构。 */
  useEffect(() => {
    if (data?.length) {
      setExpandedKeys(
        data.flatMap(node => [node.id, ...node.children.map(child => child.id)])
      );
    }
  }, [data]);

  /** 将部门业务错误转换为当前语言，其他错误保留接口信息。 */
  const getErrorMessage = (cause: unknown) => {
    const errorMessage = cause instanceof Error ? cause.message : '';
    const errors: Record<string, string> = {
      'Department not found': 'pages.department.notFound',
      'Parent department not found': 'pages.department.parentNotFound',
      'Department cannot be edited': 'pages.department.cannotEdit',
      'Department cannot be deleted': 'pages.department.cannotDelete',
      'Cannot move a department under itself or its descendants':
        'pages.department.cannotMoveUnderSelf'
    };
    return errors[errorMessage]
      ? t(errors[errorMessage])
      : errorMessage || t('pages.department.operationFailed');
  };

  const openCreate = (parent: DepartmentTreeNode | null) => {
    setFormState({ open: true, parent, editing: null });
    setFormError('');
    form.resetFields();
    form.setFieldsValue({ is_active: true });
  };

  const openEdit = (node: DepartmentTreeNode) => {
    setFormState({ open: true, parent: null, editing: node });
    setFormError('');
    form.resetFields();
    form.setFieldsValue({ name: node.name, is_active: node.is_active });
  };

  const closeModal = () =>
    setFormState({ open: false, parent: null, editing: null });

  const { loading: saving, runAsync: submitDepartment } = useRequest(
    async (values: DepartmentFormValues) => {
      const body = {
        name: values.name.trim(),
        parent_id: formState.editing
          ? formState.editing.parent_id
          : (formState.parent?.id ?? null),
        is_active: values.is_active
      };
      return formState.editing
        ? updateDepartment(formState.editing.id, body)
        : createDepartment(body);
    },
    { manual: true }
  );

  const { loading: deleting, runAsync: removeDepartment } = useRequest(
    deleteDepartment,
    { manual: true }
  );

  const handleSubmit = async (values: DepartmentFormValues) => {
    if (saving) return;
    setFormError('');
    try {
      await submitDepartment(values);
      messageApi.success(
        t(
          formState.editing
            ? 'pages.department.updateSuccess'
            : 'pages.department.createSuccess'
        )
      );
      closeModal();
      refresh();
    } catch (cause) {
      setFormError(getErrorMessage(cause));
    }
  };

  const handleDelete = async (node: DepartmentTreeNode) => {
    if (
      deleting ||
      !node.is_deletable ||
      node.children.length > 0 ||
      node.user_count > 0
    )
      return;
    try {
      await removeDepartment(node.id);
      messageApi.success(t('pages.department.deleteSuccess'));
      refresh();
    } catch (cause) {
      const detail =
        cause instanceof HttpError && cause.status === 409
          ? t(
              node.children.length > 0
                ? 'pages.department.hasChildren'
                : 'pages.department.hasUsers',
              { count: node.user_count }
            )
          : getErrorMessage(cause);
      messageApi.error(detail);
    }
  };

  /** 树节点渲染：名称 + 状态/用户数标记 + 行内操作。 */
  const titleRender = (node: DataNode) => {
    const dept = node as unknown as DepartmentTreeNode;
    const protectedNode = !dept.is_editable;
    return (
      <Space size="small">
        <Typography.Text strong={dept.parent_id === null}>
          {dept.name}
        </Typography.Text>
        {!dept.is_active && (
          <Tag color="default">{t('pages.role.inactive')}</Tag>
        )}
        {dept.user_count > 0 && (
          <Tag>
            {t('pages.department.userCount', { count: dept.user_count })}
          </Tag>
        )}
        {permissions.create && (
          <Button
            type="link"
            size="small"
            disabled={deleting}
            onClick={event => {
              event.stopPropagation();
              openCreate(dept);
            }}
          >
            {t('pages.department.addChild')}
          </Button>
        )}
        {permissions.edit && (
          <Tooltip
            title={protectedNode ? t('pages.department.cannotEdit') : undefined}
          >
            <Button
              type="link"
              size="small"
              disabled={deleting || protectedNode}
              onClick={event => {
                event.stopPropagation();
                openEdit(dept);
              }}
            >
              {t('common.edit')}
            </Button>
          </Tooltip>
        )}
        {permissions.delete && (
          <Popconfirm
            title={t('pages.department.deleteConfirm', { name: dept.name })}
            description={t('pages.department.deleteDescription')}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            disabled={
              deleting ||
              !dept.is_deletable ||
              dept.children.length > 0 ||
              dept.user_count > 0
            }
            onConfirm={() => handleDelete(dept)}
          >
            <Button type="link" size="small" danger disabled={deleting}>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        )}
      </Space>
    );
  };

  const treeData = useMemo<DataNode[]>(() => {
    const mapNode = (node: DepartmentTreeNode): DataNode => ({
      ...node,
      title: '',
      key: node.id,
      children: node.children.map(mapNode)
    });
    return (data ?? []).map(mapNode);
  }, [data]);

  return (
    <Flex gap="middle" vertical>
      {messageContextHolder}
      {error && (
        <Alert
          type="error"
          showIcon
          title={t('pages.department.loadFailed')}
          description={error.message}
          action={
            <Button onClick={refresh} loading={loading}>
              {t('common.retry')}
            </Button>
          }
        />
      )}
      <Card
        title={t('pages.department.title')}
        extra={
          <Space>
            <Button onClick={refresh} loading={loading}>
              {t('com.table.card.refresh')}
            </Button>
            {permissions.create && (
              <Button
                type="primary"
                disabled={loading || saving}
                onClick={() => openCreate(null)}
              >
                {t('pages.department.createRoot')}
              </Button>
            )}
          </Space>
        }
      >
        <Tree<DataNode>
          blockNode
          showLine
          expandedKeys={expandedKeys}
          onExpand={keys => setExpandedKeys(keys)}
          treeData={treeData}
          titleRender={titleRender}
          selectable={false}
          disabled={loading}
        />
      </Card>
      <Modal
        open={formState.open}
        title={t(
          formState.editing
            ? 'pages.department.editTitle'
            : formState.parent
              ? 'pages.department.createChildTitle'
              : 'pages.department.createTitle',
          {
            parent: formState.parent?.name
          }
        )}
        confirmLoading={saving}
        onCancel={closeModal}
        onOk={() => form.submit()}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        destroyOnHidden
      >
        <Form<DepartmentFormValues>
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          {formError && (
            <Alert
              type="error"
              showIcon
              title={formError}
              style={{ marginBottom: 16 }}
            />
          )}
          {formState.parent && !formState.editing && (
            <Typography.Paragraph type="secondary">
              {t('pages.department.parentLabel', {
                parent: formState.parent.name
              })}
            </Typography.Paragraph>
          )}
          {formState.editing && formState.editing.parent_id !== null && (
            <Typography.Paragraph type="secondary">
              {t('pages.department.moveHint')}
            </Typography.Paragraph>
          )}
          <Form.Item
            name="name"
            label={t('pages.department.name')}
            rules={[
              {
                required: true,
                whitespace: true,
                message: t('pages.department.nameRequired')
              },
              { max: 100, message: t('pages.department.nameMaxLength') }
            ]}
          >
            <Input
              allowClear
              maxLength={100}
              placeholder={t('pages.department.namePlaceholder')}
            />
          </Form.Item>
          <Form.Item
            name="is_active"
            label={t('common.status')}
            valuePropName="checked"
          >
            <Switch
              checkedChildren={t('pages.role.active')}
              unCheckedChildren={t('pages.role.inactive')}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Flex>
  );
};

export default Department;

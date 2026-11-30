import { getDepartmentTree } from '@/api/department';
import { getRoleDataScope, updateRoleDataScope } from '@/api/role';
import type { DataScopeType, DepartmentTreeNode } from '@/types/department';
import type { DepartmentIdType } from '@/types/common';
import type { RoleInfo } from '@/types/role';
import { useRequest } from 'ahooks';
import {
  Alert,
  Button,
  Flex,
  Form,
  message,
  Modal,
  Select,
  Space,
  Typography
} from 'antd';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface RoleDataScopeFormProps {
  /** 目标角色；每次打开由父组件重新挂载，重新读取服务端状态。 */
  role: RoleInfo;
  /** 当前登录用户是否具有角色数据范围设置权限。 */
  canEdit: boolean;
  onCancel: () => void;
  /** 保存成功后关闭弹窗，并刷新角色列表。 */
  onSuccess: () => void;
}

/** 档位展示标签；后端 grantable_scopes 已按"从窄到宽"排序。 */
const SCOPE_LABEL_KEYS: Record<DataScopeType, string> = {
  SELF: 'pages.role.scopeSelf',
  DEPT: 'pages.role.scopeDept',
  DEPT_AND_CHILD: 'pages.role.scopeDeptAndChild',
  CUSTOM: 'pages.role.scopeCustom',
  ALL: 'pages.role.scopeAll'
};

/** 角色数据范围设置弹窗：档位选择 + CUSTOM 授权部门多选。 */
const RoleDataScopeForm: React.FC<RoleDataScopeFormProps> = ({
  role,
  canEdit,
  onCancel,
  onSuccess
}) => {
  const { t } = useTranslation();
  const [messageApi, contextHolder] = message.useMessage();
  const [form] = Form.useForm<{
    data_scope: DataScopeType;
    dept_ids: DepartmentIdType[];
  }>();
  const [scope, setScope] = useState<DataScopeType>('SELF');
  const [saveError, setSaveError] = useState('');

  const { data, loading, error, refresh } = useRequest(
    () => getRoleDataScope(role.id),
    {
      onSuccess: result => {
        setScope(result.data_scope);
        form.setFieldsValue({
          data_scope: result.data_scope,
          dept_ids: result.dept_ids
        });
        setSaveError('');
      }
    }
  );

  const { loading: saving, runAsync: saveScope } = useRequest(
    updateRoleDataScope,
    {
      manual: true
    }
  );

  // CUSTOM 部门多选需要部门树数据；没有部门查询权限时仅展示已授权部门提示。
  // 403/加载失败不阻断弹窗：编辑时另行提示。
  const { data: departments, error: deptError } = useRequest(() =>
    getDepartmentTree()
  );

  const editable =
    canEdit &&
    Boolean(data?.editable) &&
    role.is_editable &&
    role.name !== 'admin';

  const scopeOptions = useMemo(
    () =>
      (data?.grantable_scopes ?? []).map(value => ({
        value,
        label: t(SCOPE_LABEL_KEYS[value])
      })),
    [data?.grantable_scopes, t]
  );

  /** 树数据拍平成 Select 选项，保留层级缩进展示。 */
  const deptOptions = useMemo(() => {
    const options: { value: DepartmentIdType; label: string }[] = [];
    const walk = (nodes: DepartmentTreeNode[], depth: number) => {
      nodes.forEach(node => {
        options.push({
          value: node.id,
          label: `${'　'.repeat(depth)}${node.name}`
        });
        walk(node.children, depth + 1);
      });
    };
    walk(departments ?? [], 0);
    return options;
  }, [departments]);

  const currentDeptIds = Form.useWatch('dept_ids', form) ?? [];

  /** 提交前按档位校验：CUSTOM 必须选择至少一个部门。 */
  const handleSave = async () => {
    if (!editable || saving) return;
    setSaveError('');
    try {
      const values = await form.validateFields();
      if (
        values.data_scope === 'CUSTOM' &&
        (values.dept_ids ?? []).length === 0
      ) {
        setSaveError(t('pages.role.scopeCustomRequiresDept'));
        return;
      }
      await saveScope(role.id, {
        data_scope: values.data_scope,
        dept_ids: values.data_scope === 'CUSTOM' ? values.dept_ids : []
      });
    } catch (cause) {
      if (cause && typeof cause === 'object' && 'errorFields' in cause) return;
      const errorMessage = cause instanceof Error ? cause.message : '';
      const errorKeys: Record<string, string> = {
        'Role not found': 'pages.role.notFound',
        'Role data scope cannot be changed': 'pages.role.scopeProtected',
        'Department not found': 'pages.role.scopeDeptNotFound',
        不能设置超出自身范围的数据范围: 'pages.role.scopeEscalation'
      };
      setSaveError(
        errorKeys[errorMessage]
          ? t(errorKeys[errorMessage])
          : errorMessage || t('pages.role.scopeSaveFailed')
      );
      return;
    }
    messageApi.success(t('pages.role.scopeSaveSuccess'));
    onSuccess();
  };

  const ready = Boolean(data && !loading && !error);

  return (
    <Modal
      open
      width={560}
      title={t('pages.role.scopeTitle', { name: role.display_name })}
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
              disabled={!ready}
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
        {error && (
          <Alert
            type="error"
            showIcon
            title={t('pages.role.scopeLoadFailed')}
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
            title={t('pages.role.scopeSaveFailed')}
            description={saveError}
          />
        )}
        <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
          {t('pages.role.scopeHint')}
        </Typography.Paragraph>
        {ready && (
          <Form form={form} layout="vertical" disabled={!editable}>
            <Form.Item
              name="data_scope"
              label={t('pages.role.dataScope')}
              rules={[
                { required: true, message: t('pages.role.scopeRequired') }
              ]}
            >
              <Select
                options={scopeOptions}
                placeholder={t('pages.role.scopeRequired')}
                onChange={value => setScope(value)}
              />
            </Form.Item>
            {scope === 'CUSTOM' && (
              <Form.Item
                name="dept_ids"
                label={t('pages.role.scopeDeptIds')}
                extra={
                  deptError
                    ? t('pages.role.scopeDeptLoadHint')
                    : currentDeptIds.length > 0
                      ? t('pages.role.scopeDeptSelected', {
                          count: currentDeptIds.length
                        })
                      : t('pages.role.scopeCustomRequiresDept')
                }
                rules={[
                  {
                    required: true,
                    message: t('pages.role.scopeCustomRequiresDept')
                  }
                ]}
              >
                <Select
                  mode="multiple"
                  allowClear
                  maxTagCount="responsive"
                  options={deptOptions}
                  placeholder={t('pages.role.scopeDeptPlaceholder')}
                  disabled={Boolean(deptError)}
                />
              </Form.Item>
            )}
          </Form>
        )}
      </Flex>
    </Modal>
  );
};

export default RoleDataScopeForm;

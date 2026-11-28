import { createPermission, updatePermission } from '@/api/permission';
import type { PermissionFormValues, PermissionInfo } from '@/types/permission';
import { useRequest } from 'ahooks';
import { message } from '@/utils/antd-global';
import { Alert, Form, Input, Modal, Switch } from 'antd';
import { useTranslation } from 'react-i18next';

interface PermissionFormProps {
  /** 当前编辑的权限；为空时创建新权限。 */
  permission: PermissionInfo | null;
  /** 关闭弹窗的回调。 */
  onCancel: () => void;
  /** 保存成功后关闭弹窗并刷新列表。 */
  onSuccess: () => void;
}

/**
 * 权限新增和编辑弹窗，负责字段校验、提交状态和失败后的表单保留。
 * 每次打开时由父组件挂载，避免上一次的字段和错误残留。
 */
const PermissionForm: React.FC<PermissionFormProps> = ({
  permission,
  onCancel,
  onSuccess
}) => {
  const { t } = useTranslation();
  const [form] = Form.useForm<PermissionFormValues>();
  const isEditing = permission !== null;
  const { loading, error, run } = useRequest(
    async (values: PermissionFormValues) => {
      const body: PermissionFormValues = {
        ...values,
        name: permission?.name ?? values.name.trim(),
        display_name: values.display_name.trim(),
        description: values.description?.trim() || null
      };
      if (permission) {
        await updatePermission(permission.id, body);
      } else {
        await createPermission(body);
      }
    },
    {
      manual: true,
      onSuccess: () => {
        message.success(
          t(
            isEditing
              ? 'pages.permission.updateSuccess'
              : 'pages.permission.createSuccess'
          )
        );
        onSuccess();
      }
    }
  );

  return (
    <Modal
      open
      title={t(
        isEditing
          ? 'pages.permission.editTitle'
          : 'pages.permission.createTitle'
      )}
      okText={t('pages.permission.save')}
      cancelText={t('common.cancel')}
      confirmLoading={loading}
      cancelButtonProps={{ disabled: loading }}
      closable={!loading}
      keyboard={!loading}
      maskClosable={!loading}
      onOk={() => form.submit()}
      onCancel={onCancel}
    >
      {error && (
        <Alert
          type="error"
          showIcon
          title={t('pages.permission.saveFailure')}
          description={error.message}
          style={{ marginBottom: 16 }}
        />
      )}
      <Form<PermissionFormValues>
        form={form}
        layout="vertical"
        disabled={loading}
        initialValues={{
          name: permission?.name ?? '',
          display_name: permission?.display_name ?? '',
          description: permission?.description ?? '',
          // 新增默认允许后续管理；编辑保留服务器返回的实际标记。
          is_editable: permission?.is_editable ?? true,
          is_deletable: permission?.is_deletable ?? true
        }}
        onFinish={run}
      >
        <Form.Item
          name="name"
          label={t('pages.permission.name')}
          rules={[
            {
              required: true,
              whitespace: true,
              message: t('pages.permission.nameRequired')
            },
            { max: 128, message: t('pages.permission.nameMaxLength') }
          ]}
        >
          <Input
            maxLength={128}
            disabled={isEditing}
            placeholder={t('pages.permission.namePlaceholder')}
          />
        </Form.Item>
        <Form.Item
          name="display_name"
          label={t('pages.permission.displayName')}
          rules={[
            {
              required: true,
              whitespace: true,
              message: t('pages.permission.displayNameRequired')
            },
            { max: 256, message: t('pages.permission.displayNameMaxLength') }
          ]}
        >
          <Input maxLength={256} />
        </Form.Item>
        <Form.Item name="description" label={t('pages.permission.description')}>
          <Input.TextArea rows={3} />
        </Form.Item>
        <Form.Item
          name="is_editable"
          label={t('pages.permission.isEditable')}
          valuePropName="checked"
          extra={t('pages.permission.editableHint')}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          name="is_deletable"
          label={t('pages.permission.isDeletable')}
          valuePropName="checked"
        >
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default PermissionForm;

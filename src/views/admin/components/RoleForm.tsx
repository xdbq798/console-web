import type { RoleCreateBody, RoleInfo } from '@/types/role';
import { Alert, Form, Input, Modal, Switch, type FormInstance } from 'antd';
import { useTranslation } from 'react-i18next';

interface RoleFormProps {
  form: FormInstance<RoleCreateBody>;
  open: boolean;
  role: RoleInfo | null;
  loading: boolean;
  error: string;
  onSubmit: (values: RoleCreateBody) => Promise<void>;
  onCancel: () => void;
}

/** 角色新增和编辑表单，提交失败保留输入，提交期间禁止关闭弹窗。 */
const RoleForm: React.FC<RoleFormProps> = ({
  form,
  open,
  role,
  loading,
  error,
  onSubmit,
  onCancel
}) => {
  const { t } = useTranslation();

  return (
    <Modal
      title={t(role ? 'pages.role.edit' : 'pages.role.create')}
      open={open}
      forceRender
      confirmLoading={loading}
      okText={t('pages.role.save')}
      cancelText={t('pages.role.cancel')}
      cancelButtonProps={{ disabled: loading }}
      closable={!loading}
      keyboard={!loading}
      maskClosable={false}
      onOk={() => form.submit()}
      onCancel={onCancel}
    >
      <Form<RoleCreateBody>
        form={form}
        layout="vertical"
        disabled={loading}
        onFinish={onSubmit}
      >
        {error && (
          <Alert
            type="error"
            showIcon
            title={error}
            style={{ marginBottom: 16 }}
          />
        )}
        <Form.Item
          name="name"
          label={t('pages.role.name')}
          extra={role ? t('pages.role.nameImmutable') : undefined}
          rules={[
            {
              required: true,
              whitespace: true,
              message: t('pages.role.nameRequired')
            },
            { max: 64, message: t('pages.role.nameMaxLength') }
          ]}
        >
          <Input maxLength={64} disabled={Boolean(role) || loading} />
        </Form.Item>
        <Form.Item
          name="display_name"
          label={t('pages.role.displayName')}
          rules={[
            {
              required: true,
              whitespace: true,
              message: t('pages.role.displayNameRequired')
            },
            { max: 128, message: t('pages.role.displayNameMaxLength') }
          ]}
        >
          <Input maxLength={128} />
        </Form.Item>
        <Form.Item name="description" label={t('pages.role.description')}>
          <Input.TextArea rows={3} />
        </Form.Item>
        <Form.Item
          name="is_active"
          label={t('pages.role.status')}
          valuePropName="checked"
        >
          <Switch
            checkedChildren={t('pages.role.active')}
            unCheckedChildren={t('pages.role.inactive')}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default RoleForm;

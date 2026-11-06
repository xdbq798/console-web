import { createUser, updateUserByUserId } from '@/api/user';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/user/userSlice';
import type { UserDetail, UserListItem, UserUpdateBody } from '@/types/user';
import { useRequest } from 'ahooks';
import { Alert, Form, Input, Modal, Switch } from 'antd';

interface UserFormProps {
  user?: UserListItem;
  onSaved: (user: UserDetail) => void;
  onCancel: () => void;
}

interface UserFormValues extends UserUpdateBody {
  confirm_password?: string;
}

/** 新增、编辑用户共用表单，编辑时密码留空表示保留原密码。 */
const UserForm = ({ user, onSaved, onCancel }: UserFormProps) => {
  const [form] = Form.useForm<UserFormValues>();
  const { userInfo } = useAppSelector(selectUser);
  const isCurrentUser = user?.id === userInfo?.id;
  const { loading, error, run } = useRequest(
    (values: UserFormValues) => {
      // 仅提交后端允许的字段，确认密码只用于前端校验。
      const body: UserUpdateBody = {
        name: values.name.trim(),
        email: values.email.trim(),
        description: values.description?.trim() || null,
        is_active: values.is_active,
        ...(values.password ? { password: values.password } : {})
      };
      return user
        ? updateUserByUserId(user.id, body)
        : createUser({ ...body, password: values.password! });
    },
    { manual: true, onSuccess: onSaved }
  );

  return (
    <Modal
      open
      title={user ? '编辑用户' : '新增用户'}
      okText="保存"
      cancelText="取消"
      confirmLoading={loading}
      onOk={() => form.submit()}
      onCancel={onCancel}
      cancelButtonProps={{ disabled: loading }}
      closable={!loading}
      maskClosable={!loading}
      keyboard={!loading}
    >
      {error && (
        <Alert
          type="error"
          showIcon
          title="保存失败，请修改后重试"
          description={error.message}
          style={{ marginBottom: 16 }}
        />
      )}
      <Form<UserFormValues>
        form={form}
        layout="vertical"
        disabled={loading}
        initialValues={user || { is_active: true }}
        onFinish={run}
      >
        <Form.Item
          name="name"
          label="姓名"
          rules={[
            { required: true, whitespace: true, message: '请输入姓名' },
            { max: 100, message: '姓名不能超过 100 个字符' }
          ]}
        >
          <Input maxLength={100} placeholder="请输入姓名" />
        </Form.Item>
        <Form.Item
          name="email"
          label="邮箱"
          extra={isCurrentUser ? '当前登录账号的邮箱不可修改' : undefined}
          rules={[
            { required: true, message: '请输入邮箱' },
            { type: 'email', message: '请输入有效的邮箱地址' },
            { max: 100, message: '邮箱不能超过 100 个字符' }
          ]}
        >
          <Input
            disabled={isCurrentUser}
            maxLength={100}
            placeholder="请输入邮箱"
          />
        </Form.Item>
        <Form.Item
          name="password"
          label={user ? '新密码' : '初始密码'}
          extra={user ? '留空保留原密码' : undefined}
          rules={[
            { required: !user, message: '请输入初始密码' },
            {
              validator: (_, value?: string) => {
                if (!value) return Promise.resolve();
                if (value.length < 6) {
                  return Promise.reject(new Error('密码至少为 6 个字符'));
                }
                if (new TextEncoder().encode(value).length > 72) {
                  return Promise.reject(new Error('密码不能超过 72 字节'));
                }
                return Promise.resolve();
              }
            }
          ]}
        >
          <Input.Password
            autoComplete="new-password"
            placeholder="请输入密码"
          />
        </Form.Item>
        <Form.Item
          name="confirm_password"
          label="确认密码"
          dependencies={['password']}
          rules={[
            ({ getFieldValue }) => ({
              validator: (_, value?: string) =>
                value === getFieldValue('password') ||
                (!value && !getFieldValue('password'))
                  ? Promise.resolve()
                  : Promise.reject(new Error('两次输入的密码不一致'))
            })
          ]}
        >
          <Input.Password
            autoComplete="new-password"
            placeholder="请再次输入密码"
          />
        </Form.Item>
        <Form.Item name="description" label="描述">
          <Input.TextArea
            maxLength={128}
            showCount
            rows={3}
            placeholder="请输入描述"
          />
        </Form.Item>
        <Form.Item
          name="is_active"
          label="状态"
          valuePropName="checked"
          extra={isCurrentUser ? '当前登录账号不可停用' : undefined}
        >
          <Switch
            disabled={isCurrentUser}
            checkedChildren="启用"
            unCheckedChildren="禁用"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default UserForm;

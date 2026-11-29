import { createNotice } from '@/api/notification';
import type { NoticeDetail, NoticeLevel } from '@/types/notification';
import { useRequest } from 'ahooks';
import { Alert, DatePicker, Form, Input, Modal, Select } from 'antd';
import type { Dayjs } from 'dayjs';
import MarkdownEditor from './MarkdownEditor';

interface PublishFormValues {
  title: string;
  content: string;
  level: NoticeLevel;
  publish_at: Dayjs;
}

interface PublishFormProps {
  onSaved: (notice: NoticeDetail) => void;
  onCancel: () => void;
}

const levelOptions: { value: NoticeLevel; label: string }[] = [
  { value: 'info', label: '普通（info）' },
  { value: 'success', label: '成功（success）' },
  { value: 'warning', label: '警告（warning）' },
  { value: 'error', label: '错误（error）' }
];

/** 发布通知表单：保存后生成一条待发布通知，到达发布时间全员广播。 */
const PublishForm = ({ onSaved, onCancel }: PublishFormProps) => {
  const [form] = Form.useForm<PublishFormValues>();
  const { loading, error, run } = useRequest(
    (values: PublishFormValues) =>
      createNotice({
        title: values.title.trim(),
        content: values.content.trim(),
        level: values.level,
        publish_at: values.publish_at.toISOString()
      }),
    { manual: true, onSuccess: onSaved }
  );

  return (
    <Modal
      open
      title="发布通知"
      width={880}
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
      <Form<PublishFormValues>
        form={form}
        layout="vertical"
        disabled={loading}
        initialValues={{ level: 'info' }}
        onFinish={run}
      >
        <Form.Item
          name="title"
          label="标题"
          rules={[
            { required: true, whitespace: true, message: '请输入通知标题' },
            { max: 100, message: '标题不能超过 100 个字符' }
          ]}
        >
          <Input maxLength={100} placeholder="请输入通知标题" showCount />
        </Form.Item>
        <Form.Item
          name="content"
          label="描述"
          extra="支持 Markdown 语法，不限长度；推送弹窗最多展示 500 字纯文本"
          rules={[
            { required: true, whitespace: true, message: '请输入通知内容' }
          ]}
        >
          <MarkdownEditor placeholder="请输入通知的完整内容" />
        </Form.Item>
        <Form.Item name="level" label="级别" initialValue="info">
          <Select options={levelOptions} />
        </Form.Item>
        <Form.Item
          name="publish_at"
          label="发布时间"
          extra="到达该时间后系统自动全员推送"
          rules={[
            { required: true, message: '请选择发布时间' },
            {
              validator: (_, value?: Dayjs) => {
                if (!value) return Promise.resolve();
                return value.isAfter(new Date())
                  ? Promise.resolve()
                  : Promise.reject(new Error('发布时间必须晚于当前时间'));
              }
            }
          ]}
        >
          <DatePicker
            showTime
            style={{ width: '100%' }}
            format="YYYY-MM-DD HH:mm:ss"
            placeholder="请选择发布时间"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default PublishForm;

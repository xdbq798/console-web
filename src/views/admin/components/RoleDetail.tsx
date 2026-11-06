import type { RoleInfo } from '@/types/role';
import { Alert, Button, Descriptions, Modal, Spin } from 'antd';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';

interface RoleDetailProps {
  open: boolean;
  role?: RoleInfo;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onClose: () => void;
  canViewUsers: boolean;
  onViewUsers: () => void;
}

/** 角色详情弹窗，展示最新信息、保护标记和审计时间。 */
const RoleDetail: React.FC<RoleDetailProps> = ({
  open,
  role,
  loading,
  error,
  onRetry,
  onClose,
  canViewUsers,
  onViewUsers
}) => {
  const { t } = useTranslation();

  return (
    <Modal
      title={t('pages.role.detail')}
      open={open}
      footer={null}
      onCancel={onClose}
    >
      <Spin spinning={loading}>
        {error ? (
          <Alert
            type="error"
            showIcon
            title={error}
            action={<Button onClick={onRetry}>{t('pages.role.retry')}</Button>}
          />
        ) : role ? (
          <Descriptions
            column={1}
            bordered
            items={[
              { key: 'id', label: t('pages.role.id'), children: role.id },
              { key: 'name', label: t('pages.role.name'), children: role.name },
              {
                key: 'display_name',
                label: t('pages.role.displayName'),
                children: role.display_name
              },
              {
                key: 'description',
                label: t('pages.role.description'),
                children: role.description || '-'
              },
              {
                key: 'is_active',
                label: t('pages.role.status'),
                children: t(
                  role.is_active ? 'pages.role.active' : 'pages.role.inactive'
                )
              },
              {
                key: 'is_editable',
                label: t('pages.role.isEditable'),
                children: t(
                  role.is_editable && role.name !== 'admin'
                    ? 'pages.role.yes'
                    : 'pages.role.no'
                )
              },
              {
                key: 'is_deletable',
                label: t('pages.role.isDeletable'),
                children: t(
                  role.is_deletable && role.name !== 'admin'
                    ? 'pages.role.yes'
                    : 'pages.role.no'
                )
              },
              {
                key: 'user_count',
                label: t('pages.role.userCount'),
                children: (
                  <Button
                    type="link"
                    disabled={!canViewUsers}
                    onClick={onViewUsers}
                  >
                    {role.user_count}
                  </Button>
                )
              },
              {
                key: 'created_at',
                label: t('pages.role.createdAt'),
                children: dayjs(role.created_at).format('YYYY-MM-DD HH:mm:ss')
              },
              {
                key: 'updated_at',
                label: t('pages.role.updatedAt'),
                children: dayjs(role.updated_at).format('YYYY-MM-DD HH:mm:ss')
              }
            ]}
          />
        ) : null}
      </Spin>
    </Modal>
  );
};

export default RoleDetail;

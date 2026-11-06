import { getCurrentUser } from '@/api/self';
import useEmotionCss from '@/hooks/useEmotionCss';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { saveUserInfoByAmount, selectUser } from '@/store/user/userSlice';
import { EditOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { useRequest } from 'ahooks';
import {
  Alert,
  Button,
  Card,
  Collapse,
  Descriptions,
  Empty,
  Flex,
  Modal,
  Space,
  Spin,
  Tag,
  Tooltip,
  Typography
} from 'antd';
import { useTranslation } from 'react-i18next';
import AccountSummary from './AccountSummary';

interface PersonalCenterProps {
  onClose: () => void;
  onEdit: () => void;
}

const PersonalCenter = ({ onClose, onEdit }: PersonalCenterProps) => {
  const { t } = useTranslation();
  const { userInfo } = useAppSelector(selectUser);
  const dispatch = useAppDispatch();
  const { loading, error, refresh } = useRequest(getCurrentUser, {
    onSuccess: user => dispatch(saveUserInfoByAmount(user))
  });
  const className = useEmotionCss(({ token }) => ({
    '& .ant-descriptions-item-content': { overflowWrap: 'anywhere' },
    '& .account-permissions': { maxHeight: 200, overflowY: 'auto' },
    '& .account-permissions .ant-tag': {
      whiteSpace: 'normal',
      overflowWrap: 'anywhere'
    },
    '& .account-section': { marginTop: token.marginLG }
  }));

  return (
    <Modal
      open
      centered
      title={t('layout.header.user.center')}
      width={680}
      onCancel={onClose}
      styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
      footer={
        <Space>
          <Button onClick={onClose}>{t('account.close')}</Button>
          <Button type="primary" icon={<EditOutlined />} onClick={onEdit}>
            {t('account.editProfile')}
          </Button>
        </Space>
      }
    >
      <div className={className}>
        {error && (
          <Alert
            type="error"
            showIcon
            title={t('account.loadFailure')}
            description={error.message}
            action={<Button onClick={refresh}>{t('account.retry')}</Button>}
          />
        )}
        <Spin spinning={loading}>
          {userInfo && (
            <>
              <AccountSummary user={userInfo} />
              <Descriptions
                title={t('account.basicInfo')}
                layout="vertical"
                column={{ xs: 1, sm: 2, md: 2, lg: 2, xl: 2, xxl: 2 }}
                items={[
                  { key: 'id', label: t('account.id'), children: userInfo.id },
                  {
                    key: 'name',
                    label: t('account.name'),
                    children: userInfo.name
                  },
                  {
                    key: 'email',
                    label: t('account.email'),
                    children: userInfo.email,
                    span: 2
                  },
                  {
                    key: 'description',
                    label: t('account.description'),
                    children: (
                      <Typography.Text
                        type={userInfo.description ? undefined : 'secondary'}
                        style={{ whiteSpace: 'pre-wrap' }}
                      >
                        {userInfo.description || t('account.noDescription')}
                      </Typography.Text>
                    ),
                    span: 2
                  }
                ]}
              />
              <Card
                className="account-section"
                size="small"
                title={t('account.roles')}
              >
                {userInfo.roles.length ? (
                  <Space wrap>
                    {userInfo.roles.map(role => (
                      <Tooltip key={role.id} title={role.name}>
                        <Tag color="blue">{role.display_name || role.name}</Tag>
                      </Tooltip>
                    ))}
                  </Space>
                ) : (
                  <Typography.Text type="secondary">
                    {t('account.noRoles')}
                  </Typography.Text>
                )}
              </Card>
              <Collapse
                className="account-section"
                items={[
                  {
                    key: 'permissions',
                    label: (
                      <Flex gap={8} align="center">
                        <SafetyCertificateOutlined />
                        <span>{t('account.permissions')}</span>
                        <Tag>{userInfo.permissions.length}</Tag>
                      </Flex>
                    ),
                    children: userInfo.permissions.length ? (
                      <Space wrap className="account-permissions">
                        {userInfo.permissions.map(permission => (
                          <Tooltip key={permission.id} title={permission.name}>
                            <Tag>
                              {permission.display_name || permission.name}
                            </Tag>
                          </Tooltip>
                        ))}
                      </Space>
                    ) : (
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description={t('account.noPermissions')}
                      />
                    )
                  }
                ]}
              />
            </>
          )}
        </Spin>
      </div>
    </Modal>
  );
};

export default PersonalCenter;

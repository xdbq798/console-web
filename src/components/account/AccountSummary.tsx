import useEmotionCss from '@/hooks/useEmotionCss';
import type { UserInfo } from '@/types/self';
import { UserOutlined } from '@ant-design/icons';
import { Avatar, Flex, Tag, Typography } from 'antd';
import { useTranslation } from 'react-i18next';

const AccountSummary = ({ user }: { user: UserInfo }) => {
  const { t } = useTranslation();
  const className = useEmotionCss(({ token }) => ({
    padding: token.paddingLG,
    marginBlock: `${token.margin}px ${token.marginLG}px`,
    borderRadius: token.borderRadiusLG,
    background: `linear-gradient(120deg, ${token.colorPrimaryBg}, ${token.colorFillAlter})`,
    border: `1px solid ${token.colorPrimaryBorder}`,
    '& .account-identity': { minWidth: 0, flex: 1 },
    '& .account-name': { margin: 0, overflowWrap: 'anywhere' },
    '& .account-email': { overflowWrap: 'anywhere' },
    [`@media (max-width: ${token.screenXS}px)`]: {
      padding: token.padding,
      '& .ant-avatar': { width: 48, height: 48 }
    }
  }));

  return (
    <Flex className={className} gap={16} align="center">
      <Avatar
        size={64}
        style={{ flexShrink: 0 }}
        icon={<UserOutlined />}
        src="https://gw.alipayobjects.com/zos/antfincdn/XAosXuNZyF/BiazfanxmamNRoxxVxka.png"
      />
      <div className="account-identity">
        <Flex gap={8} align="center" wrap style={{ marginBottom: 4 }}>
          <Typography.Title level={4} className="account-name">
            {user.name}
          </Typography.Title>
          <Tag color={user.is_active ? 'success' : 'error'}>
            {t(user.is_active ? 'account.active' : 'account.inactive')}
          </Tag>
        </Flex>
        <Typography.Text type="secondary" className="account-email">
          {user.email}
        </Typography.Text>
      </div>
    </Flex>
  );
};

export default AccountSummary;

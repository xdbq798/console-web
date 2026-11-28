import {
  LogoutOutlined,
  SettingOutlined,
  UserOutlined
} from '@ant-design/icons';
import { message } from '@/utils/antd-global';
import { Dropdown, Spin, type MenuProps } from 'antd';
import classNames from 'classnames';
import React, { useState } from 'react';

import { logout } from '@/api/auth';
import useEmotionCss from '@/hooks/useEmotionCss';
import { useAppSelector, useAppDispatch } from '@/store/hooks';
import { saveUserInfoByAmount } from '@/store/user/userSlice';
import { useTranslation } from 'react-i18next';
import PersonalCenter from './account/PersonalCenter';
import PersonalSettings from './account/PersonalSettings';

export const AvatarDropdown: React.FC<{
  children?: React.ReactNode;
}> = ({ children }) => {
  const dispatch = useAppDispatch();
  const userInfo = useAppSelector(state => state.user.userInfo);
  const { t } = useTranslation();
  const [dialog, setDialog] = useState<'center' | 'settings' | null>(null);
  const dropdownClassName = useEmotionCss(({ token }) => {
    return {
      [`@media screen and (max-width: ${token.screenXS}px)`]: {
        width: '100%'
      }
    };
  });

  /**
   * 退出登录，并且将当前的 url 保存
   */
  const loginOut = async () => {
    dispatch(saveUserInfoByAmount(null));
    try {
      await logout();
      message.success(t('layout.header.logout.success'));
    } catch (err) {
      message.error(err instanceof Error ? err.message : String(err));
    } finally {
      window.location.replace('/login');
    }
  };

  const onMenuClick: MenuProps['onClick'] = ({ key }) => {
    if (key === 'logout') {
      loginOut();
      return;
    }
    if (key === 'center' || key === 'settings') {
      setDialog(key);
    }
  };

  const actionClassName = useEmotionCss(({ token }) => {
    return {
      display: 'flex',
      height: '48px',
      marginLeft: 'auto',
      overflow: 'hidden',
      alignItems: 'center',
      padding: '0 8px',
      cursor: 'pointer',
      borderRadius: token.borderRadius,
      '&:hover': {
        backgroundColor: token.colorBgTextHover
      }
    };
  });

  if (!userInfo || !userInfo.name) {
    return (
      <span className={actionClassName}>
        <Spin
          size="small"
          style={{
            marginLeft: 8,
            marginRight: 8
          }}
        />
      </span>
    );
  }

  return (
    <>
      <Dropdown
        placement="bottomRight"
        className={classNames(dropdownClassName)}
        menu={{
          selectedKeys: [],
          onClick: onMenuClick,
          items: [
            {
              key: 'center',
              icon: <UserOutlined />,
              label: t('layout.header.user.center')
            },
            {
              key: 'settings',
              icon: <SettingOutlined />,
              label: t('layout.header.user.setting')
            },
            {
              type: 'divider' as const
            },
            {
              key: 'logout',
              icon: <LogoutOutlined />,
              label: t('layout.header.user.logout')
            }
          ]
        }}
      >
        {children}
      </Dropdown>
      {dialog === 'center' && (
        <PersonalCenter
          onClose={() => setDialog(null)}
          onEdit={() => setDialog('settings')}
        />
      )}
      {dialog === 'settings' && (
        <PersonalSettings onClose={() => setDialog(null)} />
      )}
    </>
  );
};

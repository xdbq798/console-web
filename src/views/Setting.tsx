import { darkTheme, lightTheme } from '@/context/ThemeContext';
import { useTheme } from '@/hooks/useTheme';
import { useTableSize } from '@/hooks/useTableSize';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/user/userSlice';
import { getStorage, setStorage, THEME_MODE } from '@/utils/storage';
import { defaultLocale, enUS } from '@/locales';
import {
  AppstoreOutlined,
  BgColorsOutlined,
  InfoCircleOutlined,
  GlobalOutlined
} from '@ant-design/icons';
import {
  App as AntdApp,
  Card,
  Descriptions,
  Divider,
  Radio,
  Space,
  Tag,
  Typography
} from 'antd';
import type { SizeType } from 'antd/es/config-provider/SizeContext';
import { useTranslation } from 'react-i18next';

const { Title, Text, Paragraph } = Typography;

const SettingPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { message } = AntdApp.useApp();
  const { updateDefaultTheme } = useTheme();
  const { tableSize, updateTableSize } = useTableSize();
  const { userInfo } = useAppSelector(selectUser);

  const themeMode = getStorage(THEME_MODE) || lightTheme.mode;
  const language = i18n.language;

  const handleThemeChange = (mode: string) => {
    setStorage(THEME_MODE, mode);
    updateDefaultTheme(mode === darkTheme.mode ? darkTheme : lightTheme);
    message.success(t('setting.saved'));
  };

  const handleTableSizeChange = (size: SizeType) => {
    updateTableSize(size);
    message.success(t('setting.saved'));
  };

  const handleLanguageChange = async (lang: string) => {
    setStorage('locale', lang);
    document.documentElement.lang = lang;
    await i18n.changeLanguage(lang);
    message.success(t('setting.saved'));
  };

  const cardTitleStyle = { fontSize: 16 };

  return (
    <div style={{ maxWidth: 880, margin: '0 auto' }}>
      {/* 外观设置 */}
      <Card
        title={
          <Space>
            <BgColorsOutlined />
            <span>{t('setting.appearance')}</span>
          </Space>
        }
        styles={{ title: cardTitleStyle }}
        style={{ marginBottom: 16 }}
      >
        <Descriptions column={1} size="middle">
          <Descriptions.Item label={t('setting.themeMode')}>
            <Radio.Group
              value={themeMode}
              onChange={e => handleThemeChange(e.target.value)}
              optionType="button"
              buttonStyle="solid"
            >
              <Radio.Button value={lightTheme.mode}>
                {t('setting.themeLight')}
              </Radio.Button>
              <Radio.Button value={darkTheme.mode}>
                {t('setting.themeDark')}
              </Radio.Button>
            </Radio.Group>
          </Descriptions.Item>
          <Descriptions.Item label={t('setting.tableSize')}>
            <Radio.Group
              value={tableSize}
              onChange={e => handleTableSizeChange(e.target.value)}
              optionType="button"
              buttonStyle="solid"
            >
              <Radio.Button value="large">
                {t('setting.sizeLarge')}
              </Radio.Button>
              <Radio.Button value="middle">
                {t('setting.sizeMiddle')}
              </Radio.Button>
              <Radio.Button value="small">
                {t('setting.sizeSmall')}
              </Radio.Button>
            </Radio.Group>
            <Text type="secondary" style={{ marginLeft: 12 }}>
              {t('setting.tableSizeHint')}
            </Text>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {/* 通用设置 */}
      <Card
        title={
          <Space>
            <AppstoreOutlined />
            <span>{t('setting.general')}</span>
          </Space>
        }
        styles={{ title: cardTitleStyle }}
        style={{ marginBottom: 16 }}
      >
        <Descriptions column={1} size="middle">
          <Descriptions.Item label={t('common.language')}>
            <Radio.Group
              value={language}
              onChange={e => handleLanguageChange(e.target.value)}
              optionType="button"
              buttonStyle="solid"
            >
              <Radio.Button value={defaultLocale}>简体中文</Radio.Button>
              <Radio.Button value={enUS}>English</Radio.Button>
            </Radio.Group>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {/* 关于系统 */}
      <Card
        title={
          <Space>
            <GlobalOutlined />
            <span>{t('setting.about')}</span>
          </Space>
        }
        styles={{ title: cardTitleStyle }}
      >
        <Space direction="vertical" size="small" style={{ width: '100%' }}>
          <Space size="middle" align="center">
            <InfoCircleOutlined style={{ fontSize: 20, opacity: 0.6 }} />
            <div>
              <Title level={5} style={{ margin: 0 }}>
                {t('setting.appName')}
              </Title>
              <Text type="secondary">{t('setting.appDesc')}</Text>
            </div>
          </Space>
          <Divider style={{ margin: '8px 0' }} />
          <Descriptions column={1} size="small">
            <Descriptions.Item label={t('setting.env')}>
              <Tag color="geekblue">{import.meta.env.MODE}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t('setting.currentUser')}>
              {userInfo ? (
                <Space wrap size={4}>
                  <Tag color="green">{userInfo.name || '-'}</Tag>
                  {userInfo.is_active ? (
                    <Tag color="processing">{t('account.active')}</Tag>
                  ) : (
                    <Tag>{t('account.inactive')}</Tag>
                  )}
                </Space>
              ) : (
                '-'
              )}
            </Descriptions.Item>
            <Descriptions.Item label={t('setting.capabilities')}>
              {userInfo?.capabilities?.length ? (
                <Space wrap size={4}>
                  {userInfo.capabilities.map(cap => (
                    <Tag key={cap}>{cap}</Tag>
                  ))}
                </Space>
              ) : (
                <Text type="secondary">{t('setting.noCapabilities')}</Text>
              )}
            </Descriptions.Item>
          </Descriptions>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            {t('app.copyright.produced')}
          </Paragraph>
        </Space>
      </Card>
    </div>
  );
};

export default SettingPage;

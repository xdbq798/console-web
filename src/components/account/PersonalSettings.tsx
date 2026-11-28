import { updateCurrentUser, type UpdateCurrentUserBody } from '@/api/self';
import { darkTheme, lightTheme } from '@/context/ThemeContext';
import { useTheme } from '@/hooks/useTheme';
import { locales } from '@/locales';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { saveUserInfoByAmount, selectUser } from '@/store/user/userSlice';
import { setStorage, THEME_MODE } from '@/utils/storage';
import { MoonOutlined, SunOutlined } from '@ant-design/icons';
import { useRequest } from 'ahooks';
import { Alert, Form, Input, Modal, Radio, Select, Space, Tabs } from 'antd';
import { message } from '@/utils/antd-global';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import AccountSummary from './AccountSummary';

interface PreferenceValues {
  theme: 'light' | 'dark';
  language: string;
}

const PersonalSettings = ({ onClose }: { onClose: () => void }) => {
  const { t, i18n } = useTranslation();
  const { userInfo } = useAppSelector(selectUser);
  const dispatch = useAppDispatch();
  const { defaultTheme, updateDefaultTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('profile');
  const [profileForm] = Form.useForm<UpdateCurrentUserBody>();
  const [preferenceForm] = Form.useForm<PreferenceValues>();
  const profileRequest = useRequest(
    async (values: UpdateCurrentUserBody) => {
      const body = {
        name: values.name.trim(),
        description: values.description?.trim() || ''
      };
      await updateCurrentUser(body);
      return body;
    },
    {
      manual: true,
      onSuccess: body => {
        if (userInfo) dispatch(saveUserInfoByAmount({ ...userInfo, ...body }));
        message.success(t('account.profileSaved'));
        onClose();
      }
    }
  );
  const preferenceRequest = useRequest(
    async (values: PreferenceValues) => {
      setStorage(THEME_MODE, values.theme);
      setStorage('locale', values.language);
      updateDefaultTheme(values.theme === 'dark' ? darkTheme : lightTheme);
      document.documentElement.lang = values.language;
      await i18n.changeLanguage(values.language);
    },
    {
      manual: true,
      onSuccess: () => {
        message.success(t('account.preferencesSaved'));
        onClose();
      }
    }
  );
  const saving = profileRequest.loading || preferenceRequest.loading;
  const error =
    activeTab === 'profile' ? profileRequest.error : preferenceRequest.error;

  return (
    <Modal
      open
      centered
      title={t('layout.header.user.setting')}
      width={640}
      okText={t('account.save')}
      cancelText={t('account.cancel')}
      confirmLoading={saving}
      onOk={() =>
        (activeTab === 'profile' ? profileForm : preferenceForm).submit()
      }
      onCancel={onClose}
      closable={!saving}
      keyboard={!saving}
      maskClosable={false}
      cancelButtonProps={{ disabled: saving }}
      styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
    >
      {userInfo && <AccountSummary user={userInfo} />}
      {error && (
        <Alert
          type="error"
          showIcon
          title={t('account.saveFailure')}
          description={error.message}
          style={{ marginBottom: 16 }}
        />
      )}
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'profile',
            label: t('account.basicSettings'),
            forceRender: true,
            disabled: saving,
            children: (
              <Form<UpdateCurrentUserBody>
                form={profileForm}
                layout="vertical"
                disabled={saving}
                initialValues={{
                  name: userInfo?.name,
                  description: userInfo?.description || ''
                }}
                onFinish={profileRequest.run}
                requiredMark={false}
              >
                <Form.Item
                  name="name"
                  label={t('account.name')}
                  rules={[
                    {
                      required: true,
                      whitespace: true,
                      message: t('account.nameRequired')
                    },
                    { max: 100, message: t('account.nameMaxLength') }
                  ]}
                >
                  <Input
                    maxLength={100}
                    placeholder={t('account.namePlaceholder')}
                  />
                </Form.Item>
                <Form.Item
                  label={t('account.email')}
                  htmlFor="account-email"
                  extra={t('account.emailHint')}
                >
                  <Input id="account-email" value={userInfo?.email} disabled />
                </Form.Item>
                <Form.Item
                  name="description"
                  label={t('account.description')}
                  rules={[
                    { max: 128, message: t('account.descriptionMaxLength') }
                  ]}
                >
                  <Input.TextArea
                    rows={4}
                    maxLength={128}
                    showCount
                    placeholder={t('account.descriptionPlaceholder')}
                    style={{ marginBottom: 12 }}
                  />
                </Form.Item>
              </Form>
            )
          },
          {
            key: 'preferences',
            label: t('account.preferences'),
            forceRender: true,
            disabled: saving,
            children: (
              <Form<PreferenceValues>
                form={preferenceForm}
                layout="vertical"
                disabled={saving}
                initialValues={{
                  theme: defaultTheme.mode,
                  language: locales[i18n.language] ? i18n.language : 'zh-CN'
                }}
                onFinish={preferenceRequest.run}
              >
                <Form.Item name="theme" label={t('account.theme')}>
                  <Radio.Group
                    optionType="button"
                    buttonStyle="solid"
                    options={[
                      {
                        value: 'light',
                        label: (
                          <Space>
                            <SunOutlined />
                            {t('account.light')}
                          </Space>
                        )
                      },
                      {
                        value: 'dark',
                        label: (
                          <Space>
                            <MoonOutlined />
                            {t('account.dark')}
                          </Space>
                        )
                      }
                    ]}
                  />
                </Form.Item>
                <Form.Item name="language" label={t('account.language')}>
                  <Select
                    options={Object.entries(locales).map(([value, locale]) => ({
                      value,
                      label: locale.lang
                    }))}
                  />
                </Form.Item>
                <Alert
                  type="info"
                  showIcon
                  title={t('account.preferencesHint')}
                />
              </Form>
            )
          }
        ]}
      />
    </Modal>
  );
};

export default PersonalSettings;

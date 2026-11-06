import { hasCapability } from '@/utils/permissions';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/user/userSlice';
import { Button, Result } from 'antd';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function PermissionBoundary({
  capability,
  children
}: {
  capability: string;
  children: ReactNode;
}) {
  const { userInfo } = useAppSelector(selectUser);
  const { t } = useTranslation();
  if (!hasCapability(userInfo, capability)) {
    return (
      <Result
        status="403"
        title="403"
        subTitle={t('permissions.forbidden')}
        extra={
          <Link to="/">
            <Button type="primary">{t('permissions.backHome')}</Button>
          </Link>
        }
      />
    );
  }
  return children;
}

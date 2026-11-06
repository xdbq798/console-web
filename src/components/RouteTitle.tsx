import FullPageLoading from '@/components/FullPageLoading';
import { defaultVar, menuData } from '@/config';
import { defaultLocale } from '@/locales';
import { Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { matchPath, Outlet, useLocation, useMatches } from 'react-router-dom';

const RouteTitle = () => {
  const { pathname } = useLocation();
  const matches = useMatches();
  const { t, i18n } = useTranslation();
  const handle = matches.at(-1)?.handle as { title?: string } | undefined;
  const route = menuData.find(item => matchPath(item.key, pathname));
  const label = route?.label;
  const pageTitle = handle?.title
    ? t(handle.title)
    : typeof label === 'string'
      ? label
      : label?.[i18n.language] ||
        label?.[i18n.resolvedLanguage || defaultLocale] ||
        label?.[defaultLocale] ||
        pathname;
  const appTitle = t('pages.login.title', { defaultValue: defaultVar.title });

  useEffect(() => {
    document.title = `${pageTitle} - ${appTitle}`;
  }, [pageTitle, appTitle]);

  return (
    <Suspense fallback={<FullPageLoading />}>
      <Outlet />
    </Suspense>
  );
};

export default RouteTitle;

import PageLayout from '@/components/PageLayout';
import { ThemeConsumer, ThemeProvider } from '@/components/Provider/Theme';
import RouteTitle from '@/components/RouteTitle';
import { TableSizeProvider } from '@/components/Provider/TableSize';
import store from '@/store';
import { saveUserInfoByAmount } from '@/store/user/userSlice';
import type { ConfigProviderProps, ThemeConfig } from 'antd';
import { App as AntdApp, ConfigProvider, Layout } from 'antd';
import { lazy, Suspense, useMemo } from 'react';
import {
  createBrowserRouter,
  createRoutesFromElements,
  Navigate,
  redirect,
  Route,
  RouterProvider,
  type LoaderFunctionArgs
} from 'react-router-dom';
import { getCurrentUser } from './api/self';
import AntdGlobal from './components/AntdGlobal';
import FullPageLoading from './components/FullPageLoading';
import './i18n';
import { ensureSession, HttpError } from './utils/http';
import { clearAllStorage } from './utils/storage';
import UserDetailPage from './views/UserDetail';
import PermissionBoundary from './components/PermissionBoundary';
import AuthorizationRefresh from './components/AuthorizationRefresh';
import SystemNotification from './components/SystemNotification';
import { firstAccessibleAdminPage } from './utils/permissions';
import { useAppSelector } from './store/hooks';
import { selectUser } from './store/user/userSlice';

import enUS from 'antd/locale/en_US';
import zhCN from 'antd/locale/zh_CN';
import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import { useTranslation } from 'react-i18next';
import { defaultLocale, enUS as enUSKey } from './locales';

console.log('zhCN', zhCN);

type Locale = ConfigProviderProps['locale'];

dayjs.locale('zh-cn');

const Dashboard = lazy(() => import('@/views/Dashboard'));
const Setting = lazy(() => import('@/views/Setting'));
const Chart = lazy(() => import('@/views/Chart'));
const Chat = lazy(() => import('@/views/Chat'));
const User = lazy(() => import('@/views/admin/user'));
const Role = lazy(() => import('@/views/admin/role'));
const Permission = lazy(() => import('@/views/admin/permission'));
const Department = lazy(() => import('@/views/admin/department'));
const Order = lazy(() => import('@/views/order'));
const TableList = lazy(() => import('@/views/list/TableList'));
const NoticeList = lazy(() => import('@/views/notification/List'));
const NoticeDetail = lazy(() => import('@/views/notification/Detail'));
const UploadDemo = lazy(() => import('@/views/UploadDemo'));
const Test = lazy(() => import('@/views/Test'));
const Markdown = lazy(() => import('@/views/preview/Markdown'));
const Pdf = lazy(() => import('@/views/preview/Pdf'));
const Editor = lazy(() => import('@/views/preview/Editor'));
const Ppt = lazy(() => import('@/views/preview/Ppt'));
const Word = lazy(() => import('@/views/preview/Word'));
const Excel = lazy(() => import('@/views/preview/Excel'));
const ErrorPage = lazy(() => import('./error-page'));
const NotFoundPage = lazy(() => import('./404-not-found'));

const Login = lazy(() => import('@/views/Login'));

interface ThemeContextProps {
  defaultTheme: ThemeConfig;
}

const protectedLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
    await ensureSession();
    const { userInfo } = store.getState().user;
    if (userInfo) return null;
    const result = await getCurrentUser();
    if (result) {
      store.dispatch(saveUserInfoByAmount(result));
      return null;
    }
    clearAllStorage();
    throw Error('登录过期, 请重新登录');
  } catch (error) {
    if (!(error instanceof HttpError) || ![401, 403].includes(error.status))
      throw error;
    clearAllStorage();
    store.dispatch(saveUserInfoByAmount(null));
    const params = new URLSearchParams();
    const pathname = new URL(request.url).pathname;
    params.set('redirect', pathname);
    return redirect(`/login?${params.toString()}`);
  }
};

const loginLoader = async () => {
  try {
    await ensureSession();
    const user = await getCurrentUser(false);
    store.dispatch(saveUserInfoByAmount(user));
    return redirect('/');
  } catch {
    return null;
  }
};

const AdminLanding = () => {
  const { userInfo } = useAppSelector(selectUser);
  return <Navigate to={firstAccessibleAdminPage(userInfo) ?? '/'} replace />;
};

const AuthorizedPage = ({
  module,
  children
}: {
  module: string;
  children: React.ReactNode;
}) => (
  <PermissionBoundary capability={`api:${module}:read`}>
    {children}
  </PermissionBoundary>
);

// 用户资料和语言变化时复用路由，保留当前页面和弹窗状态。
const router = createBrowserRouter(
  createRoutesFromElements(
    <Route element={<RouteTitle />}>
      <Route
        path="/"
        element={
          <>
            <AuthorizationRefresh />
            <SystemNotification />
            <PageLayout />
          </>
        }
        errorElement={<ErrorPage />}
        loader={protectedLoader}
      >
        <Route index element={<Dashboard />} />
        <Route
          path="chat"
          element={
            <PermissionBoundary capability="api:chat:use">
              <Chat />
            </PermissionBoundary>
          }
          handle={{ title: 'chat.title' }}
        />
        <Route path="setting" element={<Setting />} />
        <Route
          path="test"
          element={<Test />}
          handle={{ title: 'pages.test.title' }}
        />
        <Route path="admin">
          <Route index element={<AdminLanding />} />
          <Route
            path="user"
            element={
              <AuthorizedPage module="user">
                <User />
              </AuthorizedPage>
            }
          />
          <Route
            path="user/:id"
            element={
              <AuthorizedPage module="user">
                <UserDetailPage />
              </AuthorizedPage>
            }
            handle={{ title: 'pages.user.detailTitle' }}
          />
          <Route
            path="role"
            element={
              <AuthorizedPage module="role">
                <Role />
              </AuthorizedPage>
            }
          />
          <Route
            path="permission"
            element={
              <AuthorizedPage module="permission">
                <Permission />
              </AuthorizedPage>
            }
          />
          <Route
            path="department"
            element={
              <AuthorizedPage module="department">
                <Department />
              </AuthorizedPage>
            }
          />
        </Route>
        <Route
          path="order"
          element={
            <AuthorizedPage module="order">
              <Order />
            </AuthorizedPage>
          }
          handle={{ title: 'pages.order.title' }}
        />
        <Route path="list">
          <Route index element={<Navigate to="table-list" replace />} />
          <Route path="table-list" element={<TableList />} />
        </Route>
        <Route path="notifications">
          <Route index element={<NoticeList />} />
          <Route path=":id" element={<NoticeDetail />} />
        </Route>
        <Route
          path="upload-demo"
          element={
            <PermissionBoundary capability="api:upload:use">
              <UploadDemo />
            </PermissionBoundary>
          }
          handle={{ title: 'pages.uploadDemo.title' }}
        />
        <Route path="preview">
          <Route index element={<Navigate to="markdown" replace />} />
          <Route path="markdown" element={<Markdown />} />
          <Route path="pdf" element={<Pdf />} />
          <Route path="editor" element={<Editor />} />
          <Route path="ppt" element={<Ppt />} />
          <Route path="word" element={<Word />} />
          <Route path="excel" element={<Excel />} />
        </Route>
        <Route
          path="chart"
          element={
            <PermissionBoundary capability="menu:chart">
              <Chart />
            </PermissionBoundary>
          }
        />
      </Route>
      <Route
        path="login"
        element={<Login />}
        loader={loginLoader}
        handle={{ title: 'menu.login' }}
      />
      <Route
        path="404"
        element={<NotFoundPage />}
        handle={{ title: 'pages.notfound.404.title' }}
      />
      <Route
        path="*"
        element={<NotFoundPage />}
        handle={{ title: 'pages.notfound.404.title' }}
      />
    </Route>
  )
);

const App = () => {
  const { i18n } = useTranslation();
  const locale = useMemo(() => {
    const isDefault = i18n.language === defaultLocale;
    dayjs.locale(isDefault ? defaultLocale : enUSKey);
    return isDefault ? zhCN : enUS;
  }, [i18n.language]) as Locale;

  return (
    <TableSizeProvider>
      <ThemeProvider>
        <ThemeConsumer>
          {({ defaultTheme }: ThemeContextProps) => {
            return (
              <ConfigProvider
                locale={locale}
                theme={{
                  ...defaultTheme
                }}
              >
                <AntdApp>
                  <AntdGlobal />
                  <Suspense fallback={<FullPageLoading />}>
                    <Layout>
                      <RouterProvider router={router} />
                    </Layout>
                  </Suspense>
                </AntdApp>
              </ConfigProvider>
            );
          }}
        </ThemeConsumer>
      </ThemeProvider>
    </TableSizeProvider>
  );
};

export default App;

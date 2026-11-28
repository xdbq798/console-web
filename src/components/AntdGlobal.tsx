import { App } from 'antd';
import { useEffect } from 'react';
import { initAntdGlobal } from '@/utils/antd-global';

/**
 * 顶层注册组件：必须挂在 ConfigProvider 之下的 antd <App> 内。
 * 挂载后把带上下文的 message/notification/modal 实例同步到
 * @/utils/antd-global 的单例，供 http.ts 等非组件环境使用。
 */
export default function AntdGlobal() {
  const staticFunction = App.useApp();

  useEffect(() => {
    initAntdGlobal({
      message: staticFunction.message,
      notification: staticFunction.notification,
      modal: staticFunction.modal
    });
  }, [staticFunction]);

  return null;
}

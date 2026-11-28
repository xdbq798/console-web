import {
  message as staticMessage,
  Modal as staticModal,
  notification as staticNotification
} from 'antd';
import type { MessageInstance } from 'antd/es/message/interface';
import type { ModalStaticFunctions } from 'antd/es/modal/confirm';
import type { NotificationInstance } from 'antd/es/notification/interface';

// 顶层注册前（如路由 loader 阶段的请求失败）退回 antd 静态方法兜底；
// AntdGlobal 挂载后切换为 App 实例，可消费 ConfigProvider 主题等上下文。
let message: MessageInstance = staticMessage as unknown as MessageInstance;
let notification: NotificationInstance = staticNotification;
let modal: Omit<ModalStaticFunctions, 'warn'> = staticModal as unknown as Omit<
  ModalStaticFunctions,
  'warn'
>;

/** 由顶层注册组件在挂载后调用，写入带上下文的实例。 */
export function initAntdGlobal(instances: {
  message: MessageInstance;
  notification: NotificationInstance;
  modal: Omit<ModalStaticFunctions, 'warn'>;
}): void {
  message = instances.message;
  notification = instances.notification;
  modal = instances.modal;
}

// ESM live binding：初始化后调用方拿到的即是 App 实例。
export { message, notification, modal };

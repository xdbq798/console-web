import type { JSX } from 'react';

export default [
  {
    id: 1,
    pid: 0,
    permission: 'menu:dashboard',
    label: {
      'zh-CN': '仪表盘',
      'en-US': 'Dashboard'
    },
    key: '/',
    icon: 'HomeOutlined'
  },
  {
    id: 2,
    pid: 0,
    permission: 'menu:chart',
    label: {
      'zh-CN': '图表',
      'en-US': 'Chart'
    },
    key: '/chart',
    icon: 'PieChartOutlined'
  },
  {
    id: 7,
    pid: 0,
    permission: 'menu:chat',
    label: { 'zh-CN': 'AI 对话', 'en-US': 'AI Chat' },
    key: '/chat',
    icon: 'RobotOutlined'
  },
  {
    id: 8,
    pid: 0,
    permission: 'menu:upload',
    label: { 'zh-CN': '断点续传', 'en-US': 'Upload' },
    key: '/upload-demo',
    icon: 'CloudUploadOutlined'
  },
  {
    id: 11,
    pid: 0,
    permission: 'menu:order',
    label: { 'zh-CN': '订单管理', 'en-US': 'Orders' },
    key: '/order',
    icon: 'ProfileOutlined'
  },
  {
    id: 3,
    pid: 0,
    permission: [
      'menu:user',
      'menu:permission',
      'menu:role',
      'menu:department'
    ],
    label: {
      'zh-CN': 'RBAC管理',
      'en-US': 'RBAC'
    },
    key: '/admin',
    icon: 'TeamOutlined'
  },
  {
    id: 31,
    pid: 3,
    permission: 'menu:user',
    label: {
      'zh-CN': '用户管理',
      'en-US': 'User'
    },
    key: '/admin/user',
    icon: 'UserOutlined'
  },
  {
    id: 32,
    pid: 3,
    permission: 'menu:permission',
    label: {
      'zh-CN': '权限管理',
      'en-US': 'Permission'
    },
    key: '/admin/permission',
    icon: 'OneToOneOutlined'
  },
  {
    id: 33,
    pid: 3,
    permission: 'menu:role',
    label: {
      'zh-CN': '角色管理',
      'en-US': 'Role'
    },
    key: '/admin/role',
    icon: 'ClusterOutlined'
  },
  {
    id: 34,
    pid: 3,
    permission: 'menu:department',
    label: {
      'zh-CN': '部门管理',
      'en-US': 'Department'
    },
    key: '/admin/department',
    icon: 'ApartmentOutlined'
  },
  {
    id: 4,
    pid: 0,
    label: {
      'zh-CN': '列表页',
      'en-US': 'List'
    },
    key: '/list',
    icon: 'GroupOutlined'
  },
  {
    id: 9,
    pid: 0,
    label: {
      'zh-CN': '通知中心',
      'en-US': 'Notifications'
    },
    key: '/notifications',
    icon: 'BellOutlined'
  },
  {
    id: 41,
    pid: 4,
    label: {
      'zh-CN': '查询表格',
      'en-US': 'User'
    },
    key: '/list/table-list',
    icon: 'TableOutlined'
  },
  {
    id: 6,
    pid: 0,
    label: {
      'zh-CN': '预览页',
      'en-US': 'Preview'
    },
    key: '/preview',
    icon: 'ProfileOutlined'
  },
  {
    id: 61,
    pid: 6,
    label: {
      'zh-CN': 'Markdown',
      'en-US': 'Markdown'
    },
    key: '/preview/markdown',
    icon: 'FileMarkdownOutlined'
  },
  {
    id: 62,
    pid: 6,
    label: {
      'zh-CN': 'PDF',
      'en-US': 'PDF'
    },
    key: '/preview/pdf',
    icon: 'FilePdfOutlined'
  },
  {
    id: 63,
    pid: 6,
    label: {
      'zh-CN': '编辑器',
      'en-US': 'Editor'
    },
    key: '/preview/editor',
    icon: 'CodepenOutlined'
  },
  {
    id: 64,
    pid: 6,
    label: { 'zh-CN': 'PPT 预览', 'en-US': 'PPT Preview' },
    key: '/preview/ppt',
    icon: 'FilePptOutlined'
  },
  {
    id: 65,
    pid: 6,
    label: { 'zh-CN': 'Word 预览', 'en-US': 'Word Preview' },
    key: '/preview/word',
    icon: 'FileWordOutlined'
  },
  {
    id: 66,
    pid: 6,
    label: { 'zh-CN': 'Excel 预览', 'en-US': 'Excel Preview' },
    key: '/preview/excel',
    icon: 'FileExcelOutlined'
  },
  {
    id: 10,
    pid: 0,
    label: {
      'zh-CN': '测试页面',
      'en-US': 'Test'
    },
    key: '/test',
    icon: 'ExperimentOutlined'
  },
  {
    id: 5,
    pid: 0,
    permission: 'menu:setting',
    label: {
      'zh-CN': '系统设置',
      'en-US': 'Setting'
    },
    key: '/setting',
    icon: 'SettingOutlined'
  }
] as const as RouteItem[];

export type RouteItem = {
  id: number;
  key: string;
  pid: number;
  permission: string | string[];
  label:
    | {
        'zh-CN': string;
        'en-US': string;
        [key: string]: string;
      }
    | string;
  icon: string | Element | JSX.Element;
  children?: RouteItem[];
};

import { AntDesignOutlined } from '@ant-design/icons';
import React from 'react';
// 显式映射代替 import * as Icons：命名空间导入会让 tree-shaking 失效，
// 把 @ant-design/icons 全部约 1500 个图标打进 bundle。
// 新增菜单图标时，在 menu.ts 里加 icon 字符串的同时需要在这里补一行注册。
import BellOutlined from '@ant-design/icons/BellOutlined';
import CloudUploadOutlined from '@ant-design/icons/CloudUploadOutlined';
import ClusterOutlined from '@ant-design/icons/ClusterOutlined';
import CodepenOutlined from '@ant-design/icons/CodepenOutlined';
import ExperimentOutlined from '@ant-design/icons/ExperimentOutlined';
import FileExcelOutlined from '@ant-design/icons/FileExcelOutlined';
import FileMarkdownOutlined from '@ant-design/icons/FileMarkdownOutlined';
import FilePdfOutlined from '@ant-design/icons/FilePdfOutlined';
import FilePptOutlined from '@ant-design/icons/FilePptOutlined';
import FileWordOutlined from '@ant-design/icons/FileWordOutlined';
import GroupOutlined from '@ant-design/icons/GroupOutlined';
import HomeOutlined from '@ant-design/icons/HomeOutlined';
import OneToOneOutlined from '@ant-design/icons/OneToOneOutlined';
import PieChartOutlined from '@ant-design/icons/PieChartOutlined';
import ProfileOutlined from '@ant-design/icons/ProfileOutlined';
import RobotOutlined from '@ant-design/icons/RobotOutlined';
import SettingOutlined from '@ant-design/icons/SettingOutlined';
import TableOutlined from '@ant-design/icons/TableOutlined';
import TeamOutlined from '@ant-design/icons/TeamOutlined';
import UserOutlined from '@ant-design/icons/UserOutlined';

const iconMap: Record<string, React.FC> = {
  BellOutlined,
  CloudUploadOutlined,
  ClusterOutlined,
  CodepenOutlined,
  ExperimentOutlined,
  FileExcelOutlined,
  FileMarkdownOutlined,
  FilePdfOutlined,
  FilePptOutlined,
  FileWordOutlined,
  GroupOutlined,
  HomeOutlined,
  OneToOneOutlined,
  PieChartOutlined,
  ProfileOutlined,
  RobotOutlined,
  SettingOutlined,
  TableOutlined,
  TeamOutlined,
  UserOutlined
};

const IconRenderer = (iconName: string) => {
  const Icon = iconMap[iconName];
  if (!Icon) return <AntDesignOutlined />;
  return React.createElement(Icon);
};

export default IconRenderer;

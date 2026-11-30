# React Console UI

> 基于 `vite` 创建的 `react` + `typescript` 项目，为 [console-api](https://github.com/xdbq798/console-api) 提供前端界面。
>
> UI 界面使用 `ant-design` 组件库构建，界面风格参考 [`ant-design-pro`](https://preview.pro.ant.design/) 。

## 功能介绍

- **登录认证**：用户登录，会话过期自动跳转登录页并保留回跳地址
- **仪表盘**：系统概览主页
- **图表**：数据可视化图表展示
- **AI 对话**：基于后端大模型的聊天对话，支持 Markdown 渲染
- **断点续传**：大文件分片上传，中断后可续传
- **订单管理**：订单查询与管理
- **RBAC 管理**：用户、角色、权限、部门管理，权限与角色的分配和关联
- **列表页**：通用查询表格示例
- **通知中心**：系统通知的列表与详情查看
- **文件预览**：浏览器内预览 Markdown、PDF、PPT（`.pptx`）、Word（`.docx`）、Excel（`.xlsx` / `.xls`），支持本地文件或在线文档链接，本地文件不上传服务器
- **代码编辑器**：基于 Monaco 的在线代码编辑
- **系统设置**：系统参数配置
- **个人中心**：个人资料查看与账号设置
- **国际化**：界面支持中文 / 英文切换
- **主题**：支持明暗主题切换

## 快速开始

```bash
pnpm install     # 安装依赖
pnpm run dev     # 启动开发服务
pnpm run build   # 打包项目
```

## Docker 部署

前端通过多阶段 Docker 镜像部署：`node` 构建静态资源，`nginx` 托管并同源反向代理 `/api` 与 `/socket.io` 到后端容器（WebSocket 已透传）。

与后端统一编排（推荐）：在 `console-api` 下执行 `bash scripts/start.sh prod --docker`，会一并构建并启动 `web` 服务（默认映射宿主机 80 端口，可通过 `WEB_PORT` / `WEB_BIND_ADDRESS` 覆盖）。

单独构建镜像：

```bash
# 默认 production 构建；其他环境传 --build-arg BUILD_COMMAND=build:test / build:pre / build:prod
docker build -t console-web:local .
```

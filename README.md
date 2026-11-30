# React Console UI

> 基于 `vite` 创建的 `react` + `typescript` 项目，为 [console-server](https://github.com/xdbq798/console_server) 提供前端界面。
>
> UI 界面使用 `ant-design` 组件库构建，界面风格参考 [`ant-design-pro`](https://preview.pro.ant.design/) 。

## 项目概述

1. 使用 `i18next` 实现多语言
2. 使用 `redux` 实现状态管理
3. 使用 `tailwindcss` 实现样式
4. 使用 `echarts` 实现图表
5. 使用 `ant-design` 实现 UI 组件
6. 使用 `eslint` + `prettier`实现代码规范和格式化
7. 使用 `husky` + `commitlint` 实现代码提交规范

## 快速开始

1. 安装依赖

```bash
npm install
```

2. 启动项目

```bash
npm run dev
```

3. 打包项目

```bash
npm run build
```

## Docker 部署

前端通过多阶段 Docker 镜像部署：`node` 构建静态资源，`nginx` 托管并同源反向代理 `/api` 与 `/socket.io` 到后端容器（WebSocket 已透传）。

与后端统一编排（推荐）：在 `console_server` 下执行 `bash scripts/start.sh prod --docker`，会一并构建并启动 `web` 服务（默认映射宿主机 80 端口，可通过 `WEB_PORT` / `WEB_BIND_ADDRESS` 覆盖）。

单独构建镜像：

```bash
# 默认 production 构建；其他环境传 --build-arg BUILD_COMMAND=build:test / build:pre / build:prod
docker build -t console-web:local .
```

## 功能介绍

预览菜单新增 `/preview/ppt`、`/preview/word`、`/preview/excel` 三个页面，使用 `pptx-preview`、`docx-preview` 和 ExcelJS 在浏览器中解析文件。Excel 的 OOXML 图表通过 JSZip 读取后交给 ECharts 渲染，数字和日期通过 SSF 格式化；旧版 XLS 保留 `@js-preview/excel`。预览依赖按路由延迟加载。

页面默认展示 `public/preview-examples` 下的本地示例，支持选择或拖拽文件、加载 HTTP/HTTPS 文档链接、下载原文件、清空和失败重试。本地文件不会上传到服务器，文件大小限制为 50 MB；远程地址需允许跨域读取，接口返回登录 HTML 时会提示加载失败。连续更换文件或离开页面会取消读取并清理预览，迟到的解析结果不会覆盖当前文件。

- PPT 支持 `.pptx`，连续展示幻灯片，随容器宽度缩放；兼容 `ppt/slides/media` 和 `ppt/slides/charts` 等资源路径，并修正 SVG 的媒体类型。规范化只作用于预览副本，下载保留原文件。旧版 `.ppt` 请先转换为 `.pptx`。动画、复杂形状等不保证与 PowerPoint 一致。
- Word 支持 `.docx`，展示分页、表格、图片和页眉页脚；旧版 `.doc` 请先转换为 `.docx`。复杂版式不保证与 Word 一致。
- Excel 支持 `.xlsx` / `.xls`，提供只读工作表切换。XLSX 展示单元格样式、合并单元格、富文本、布尔值、错误值、日期和完整超链接，行高随文本自动展开，点击单元格可查看和复制完整内容。支持柱状、条形、折线、面积、饼图、环形和散点图，按原工作表锚点放置，数据优先从引用的单元格范围读取。公式展示文件保存时的缓存结果，无缓存时显示公式，不重新计算，不运行宏。三维图表按二维形式展示；其他复杂图表和旧版 XLS 的图表暂不支持。

Excel 在同源 iframe 中渲染，切换文件会销毁整个预览文档，释放表格库的全局监听和异步回调。Vite 同时构建 `excel-preview.html`，生产部署需一并发布该文件及其资源。

运行 `pnpm test:preview` 验证文件读取、格式错误、大小限制、取消处理、资源路径、图表和特殊单元格内容，运行 `pnpm build` 验证生产打包。

1. 登录
2. 主页
3. 配置管理
4. 日志管理
5. rbac 管理

权限和角色采用「使用中的对象禁止删除，先解除关联，再删除」规则：

- 权限列表及详情展示关联角色数，点击数量查看角色，再打开权限设置取消关联。
- 角色列表及详情展示关联用户数，点击数量查看用户，再打开角色设置取消关联。
- 使用中的对象禁用删除按钮；后端也会检查引用，旧列表删除失败时展示原因并刷新数量。
- 无关联用户的角色可以删除，删除时清理其权限配置，保留权限实体。
- 查看关联角色需要角色查询或角色授权权限；查看关联用户需要用户查询或角色分配权限。
- 设置、解除关联、停用和删除成功后立即同步当前用户的有效权限。原有系统角色、账号及基础角色保护继续生效。

权限相关回归测试：

```bash
npm run test:permissions
```

后端需同步部署，并按后端 README 执行已有数据库的删除外键升级脚本。

## Console Server

[console-server](https://github.com/xdbq798/console_server)

### 登录凭证存储

访问 token 仅保存在内存中，页面刷新通过 HttpOnly refresh Cookie 恢复登录。新版启动时自动删除历史 localStorage/sessionStorage 中的 token 和 `rememberMe` 明文密码；主题、语言等偏好继续保留。「记住我」控制服务端 Cookie 是否持久化，不会保存密码或自动填入默认管理员凭证。

登录、刷新与退出使用 `POST`，携带 JSON Content-Type 和 `X-CSRF-Protection: 1`。同一标签页的并发请求共享刷新结果；较慢旧请求返回 401 时优先使用已换发的 token 重试。登录、刷新和退出在同源标签页之间共享 Web Lock；不支持时使用 IndexedDB 的原子租约，支持续期、过期锁恢复和失锁后拒绝迟到结果。IndexedDB 只存锁元数据，协调功能不可用时拒绝发送会话操作。

退出立即清空内存、丢弃在途刷新结果，并通知其他标签页。请求使用 AbortSignal 限制等待和网络操作时间。服务端提供 `/api/auth/logout-all` 用于撤销当前账号全部登录会话，改密和停用也会撤销已有会话。

开发代理保留前端 Host 以支持后端 Origin 校验。生产代理若改写公开来源，需要在后端配置 `AUTH_ALLOWED_ORIGINS` JSON 数组，详见后端 README。前后端需同时部署，认证接口失败返回 401，权限和来源拒绝返回 403。

验证：`npm run test:permissions`（包含鉴权与存储回归）、`npm run build`。

## AI 对话

登录后在 `/chat` 使用 DeepSeek 多轮流式对话，支持 Markdown、停止生成和新建对话。页面及菜单由后端 `api:chat:use` 能力控制，管理员可给用户分配 `ai_user`（AI 对话用户）角色。后端配置与数据库增量授权步骤见 [接入说明](../console_server/docs/DeepSeek流式对话接入.md)。运行 `pnpm test:chat` 验证流式分片和取消处理。

回复使用 `@ant-design/x-markdown` 渲染，支持未闭合 Markdown 的流式补全、按标题分段复用、`highlight.js` 代码高亮与复制，以及 KaTeX 数学公式。渲染状态跟随每条回复，完成、停止或失败时刷新剩余内容。原始 HTML 按文本显示，链接经过净化处理；代码和表格可横向滚动，颜色跟随 Ant Design 深浅色主题。运行 `pnpm test:chat` 同时验证 Markdown 渲染与流式结束行为。

流式请求统一封装在 `src/utils/request-stream.ts` 的 `requestStream<T>(url, options)` 中，支持 GET 查询参数、POST 请求体、自定义请求头和 `AbortSignal`。它复用 `http` 的登录凭证与 HTTP 错误处理，逐个交付 `{ event, data }` SSE 事件；`onEvent` 返回 `undefined` 继续读取，返回结果则完成请求。业务完成前的断流会报错，流中不会自动重试。`src/api/chat.ts` 的 `streamChat()` 只负责消息参数和聊天事件处理，页面继续通过它接收文本片段及完成信息。

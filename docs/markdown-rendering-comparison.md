# 前端 Markdown 渲染方案对比

> 整理时间：2026-11-29
> 范围：`react-console-ui` 中三套并存的 Markdown 渲染实现

目前项目中共有 **三套独立的 Markdown 渲染方案**，分别服务于不同业务场景：

| #   | 方案                  | 核心依赖                 | 业务场景                             |
| --- | --------------------- | ------------------------ | ------------------------------------ |
| 1   | `ChatMarkdown`        | `@ant-design/x-markdown` | AI 聊天流式输出                      |
| 2   | `Markdown`（自封装）  | `markdown-it` + 插件     | 通用静态内容预览                     |
| 3   | 通知中心 md-editor-rt | `md-editor-rt`           | 通知编写（编辑器）+ 详情展示（预览） |

---

## 一、方案 1：ChatMarkdown（聊天流式渲染）

**位置**：`src/components/ChatMarkdown/index.tsx`
**使用处**：`src/views/Chat.tsx`（AI 对话气泡）
**依赖**：`@ant-design/x-markdown@^2.10.0`、`highlight.js`、KaTeX（latex 插件）

### 实现要点

- **流式优先**：通过 `StreamingOption`（`incremental: true` + `incompleteMarkdown: 'complete'`）支持 SSE 增量渲染、未闭合 Markdown 容错；`memo` + 稳定的 `components`/`config` 引用避免每个 chunk 触发重新挂载。
- **自定义代码块**：`Code` 组件带语言标签 + 一键复制（antd `copyable`）；`Pre` 组件刻意透传，避免复制控件被套进 `pre` 或重复嵌套。
- **安全性**：`escapeRawHtml` 转义原始 HTML；`dangerouslySetInnerHTML` 注入的 HTML 仅来自 highlight.js（已转义）。
- **主题适配**：样式全部通过 `useEmotionCss` + antd token 实现（含 hljs 配色 token 映射），明暗主题自适应；通过 `disableDefaultStyles` 关闭库默认的 pre/code/table 样式后自行接管。
- **其他配置**：`gfm`、`breaks`、`openLinksInNewTab`；Latex 经官方插件（`trust: false`、`throwOnError: false`）。

---

## 二、方案 2：Markdown（markdown-it 自封装）

**位置**：`src/components/Markdown/index.tsx` + `markdownIt.ts`
**使用处**：`src/views/preview/Markdown.tsx`（预览页 `/preview/markdown`，展示 `src/mock/markdownData.ts`）
**依赖**：`markdown-it@^14.1.0`、`markdown-it-anchor`、`markdown-it-texmath`（KaTeX）、`highlight.js`

### 实现要点

- **经典整段渲染**：`markdownIt.render(content)` 一次性产出 HTML，`dangerouslySetInnerHTML` 注入，`useMemo` 缓存。
- **markdown-it 配置**（`markdownIt.ts`）：`html: true`（允许原始 HTML，**存在 XSS 风险**）、`linkify`、`typographer`、`langPrefix: 'ds-'`；hljs 在 highlight 钩子内高亮。
- **插件**：`markdown-it-anchor`（标题锚点，permalink 关闭）、`markdown-it-texmath`（dollars 分隔符公式）。
- **样式**：Emotion + antd token，但代码高亮配色直接引入全局 `highlight.js/styles/github.css` 与 `katex/dist/katex.min.css`，暗色主题下 github.css 可能不协调。
- **遗留问题**：`index.tsx:14` 有一行调试用 `console.log`。

---

## 三、方案 3：通知中心 md-editor-rt

**位置**：`src/views/notification/`（`Detail.tsx`、`components/MarkdownEditor.tsx`）
**使用处**：通知发布表单（编辑）+ 通知详情页（展示）
**依赖**：`md-editor-rt@^7.1.2`（编辑器与预览同一渲染引擎）

### 3.1 编辑端：`MdEditor`

- `value/onChange` 接口与 antd Form 兼容，可直接作为 `Form.Item` 受控子组件。
- 工具栏精简为通知写作常用能力：加粗/下划线/斜体/删除线、标题、引用、有序/无序/任务列表、行内代码/代码块、链接、表格 + 撤销重做 + 分屏实时预览。
- 主题跟随 `ThemeContext`；`noUploadImg`、`noKatex`、`noMermaid` 禁用图片上传/公式/流程图。
- 引入完整样式 `md-editor-rt/lib/style.css`。

### 3.2 展示端：`MdPreview`

- 纯预览组件，引入轻量样式 `md-editor-rt/lib/preview.css`。
- 与编辑端保持同一渲染引擎，保证"编辑所见 = 展示所得"。
- 同样跟随 ThemeContext 切换明暗主题、`zh_CN` locale、`noKatex`/`noMermaid`。

### 3.3 全局样式补丁

`src/styles/global.css` 中针对 Tailwind Preflight 全局重置 `ul/ol` 的问题，在 `.md-editor-preview` / `.md-editor-previewOnly` 容器内恢复列表样式（编辑器预览窗格与通知详情页共用）。

---

## 四、横向对比

| 维度         | ChatMarkdown                     | Markdown（自封装）                             | 通知中心 md-editor-rt                                  |
| ------------ | -------------------------------- | ---------------------------------------------- | ------------------------------------------------------ |
| 渲染引擎     | @ant-design/x-markdown           | markdown-it                                    | md-editor-rt 内置（markdown-it 内核）                  |
| 场景         | AI 聊天流式输出                  | 静态内容预览                                   | 通知编写 + 详情展示                                    |
| 流式渲染     | ✅ 增量 + 未闭合容错             | ❌                                             | ❌                                                     |
| 编辑能力     | ❌                               | ❌                                             | ✅ 完整工具栏编辑器                                    |
| 原始 HTML    | `escapeRawHtml` 转义（安全）     | `html: true` 直接渲染（有 XSS 面）             | 编辑器默认策略（markdown-it 内核）                     |
| 代码块       | 自定义组件：语言标签 + 复制按钮  | highlight 钩子输出 `<pre class="hljs">`        | 内置代码高亮 + 编辑器工具栏                            |
| 数学公式     | latex 插件（KaTeX）              | markdown-it-texmath（KaTeX）                   | 关闭（noKatex）                                        |
| 主题适配     | 全 token 化，明暗自适应          | token + 全局 github.css 混用，暗色下可能不协调 | 跟随 ThemeContext，原生支持明暗                        |
| 样式引入方式 | Emotion + antd token，无全局 CSS | Emotion + 全局 CSS（hljs/katex）               | 库自带 CSS（style.css / preview.css）+ global.css 补丁 |
| 安全性       | 好                               | 弱（html: true）                               | 中                                                     |
| 包体积贡献   | x-markdown + hljs + katex        | markdown-it + hljs + katex                     | md-editor-rt（编辑器体积较大）                         |
| 测试覆盖     | `tests/chat-markdown.test.mjs`   | 无                                             | 无                                                     |

---

## 五、现状评估与收敛建议

1. **三套引擎并存的问题**：渲染细节（GFM 兼容性、HTML 安全策略、样式表现）不一致；依赖重复（hljs、katex 多处引入）；维护成本高。
2. **通知中心必须保留 md-editor-rt**：它是唯一带编辑能力的方案，且编辑/展示同引擎是产品要求。
3. **Chat 与通用预览可收敛**：两者都是只读渲染。`ChatMarkdown` 在流式能力、安全性（escapeRawHtml）、主题 token 化上最完整——建议将方案 2 的使用场景迁移到 ChatMarkdown（关闭 streaming 即可当静态渲染用），markdown-it 封装可逐步下线。
4. **待处理的小问题**：
   - `src/components/Markdown/index.tsx:14` 遗留 `console.log`；
   - 方案 2 的 `html: true` 若保留，需评估内容来源是否可信或增加 sanitize（如 DOMPurify）；
   - 方案 2 的全局 `github.css` 在暗色主题下高亮配色不适配，迁移前可先给该页加暗色主题的 hljs 样式或直接迁移到 ChatMarkdown。

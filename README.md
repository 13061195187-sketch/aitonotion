# AI to Notion — ChatGPT & Gemini 边读边筛选、整理与沉淀插件

一款专为 **ChatGPT** (`chatgpt.com` / `chat.openai.com`) 与 **Gemini** (`gemini.google.com`) 网页版头脑风暴场景打造的 Chrome 侧边栏插件（Manifest V3）。

解决“聊完之后不想全文硬塞进 Notion 再重读，又不想来回复制粘贴”的高摩擦痛点，把 **边读边勾选 → 顺手写批注 → AI/本地逻辑整理 → 一键沉淀到 Notion / 飞书 / 本地笔记库** 整合在一个极轻量的侧边工作流中。

---

## 核心功能

- **边读边筛选（段落级轻量勾选框）**：打开右侧 Chrome Side Panel 后，左侧 ChatGPT / Gemini 对话的每一条提问、段落、标题、列表要点、代码块与表格左侧自动出现非侵入式勾选框（Shadow DOM 实现，不破坏原网页样式与流式输出）。
  - 支持**父列表项仅摘录标题**而不强行带入嵌套细碎子项。
  - 支持每条 AI 回复顶部的 **「全选此条」**，以及侧边栏的 **「仅选要点」「全选 AI」** 快捷提取。
- **右侧灵感摘录与批注**：
  - 实时渲染精美排版预览（非丑陋原始 Markdown）。
  - 支持对任意摘录 **直接编辑正文**、**写下你的专属批注 (`💡`)**、调整顺序，以及一键 **定位跳转并高亮左侧原文**。
  - 支持 **单对话模式** 与 **跨对话收集模式**（把多个 ChatGPT / Gemini 跳跃发散的对话灵感收集到同一篇笔记里再统一串联）。
- **整理稿（3 种零摩擦整理方式）**：
  - **AI 一键整理**：内置 4 种预设（结构化沉淀 / 极简要点 / 非线性逻辑串联 / 自定义提示词），支持 Google Gemini、OpenAI、DeepSeek 及任意 OpenAI 兼容接口（OpenRouter / SiliconFlow / 本地 Ollama）。
  - **离线本地智能整理**：无需配置 API Key，自动去除对话过渡废话、突出个人批注并生成结构化 Markdown。
  - **一键复制给外部 Agent**：复制完整提示词 + 所有摘录与批注，直接粘贴给 Codex / Claude Code / 本地 Agent 深度重构。
- **无缝沉淀到 Notion / 飞书 / 本地**：
  - **直连官方 Notion API**：自动搜索已授权的 Notion **Database（数据库）** 与 **Page（页面）**；自动识别数据库标题列及可选属性（来源平台、标签、原始链接、日期）；支持富文本、表格、代码块、Callout 批注块、折叠「原始摘录与对话溯源」块，并自动分批突破 Notion 单次 100 Block 限制。
  - **双格式一键复制**：同时写入富文本 HTML 与纯 Markdown，直接粘贴到 Notion、飞书文档、Apple Notes、Obsidian 均保持清晰排版。
  - **内置离线本地笔记库 + `.md` 导出**：支持搜索、随时回看与补发同步到 Notion。

---

## 安装到 Chrome（开箱即用，无需安装 npm）

仓库已内置编译好的 `dist/` 插件成品目录，直接拉取即可加载：

### 1. 拉取仓库

```bash
git clone https://github.com/13061195187-sketch/aitonotion.git
```

（如果你有修改源码的需求，可在安装 Node.js 后运行 `npm install && npm run build` 重新生成 `dist/`。）

### 2. 加载到 Chrome 浏览器

1. 打开 Chrome 地址栏输入 `chrome://extensions/` 并回车。
2. 打开右上角的 **「开发者模式」** 开关。
3. 点击左上角 **「加载已解压的扩展程序」**，选择 `aitonotion/dist` 目录。
4. 建议将 **AI to Notion** 固定到 Chrome 工具栏。打开任意 ChatGPT 或 Gemini 对话页面，点击插件图标即可呼出右侧面板并激活左侧段落勾选框。

---

## 3 步接入你的 Notion

1. 打开 [Notion Integrations](https://www.notion.so/profile/integrations)，点击 **New integration** 创建一个内部集成，复制 `Internal Integration Secret`（`ntn_...` 或 `secret_...`）。
2. 打开你用来存放笔记的 Notion **数据库（Database）** 或 **父页面（Page）**，点击右上角 `··· → Connections / 连接`，把刚创建的集成添加进去。
3. 在插件侧边栏切换到 **「设置」** 标签页，粘贴 Token 并点击 **「连接并加载 Notion 页面 / 数据库」**，选中默认保存目标即可一键推送。

---

## 开发与测试

```bash
# 运行单元测试（DOM 扫描、Markdown 提取、Notion Block 转换、本地整理器）
npm test

# 启动本地交互式沙盒（左右分屏模拟 ChatGPT / Gemini + 侧边栏，访问 /preview.html）
npm run dev
```
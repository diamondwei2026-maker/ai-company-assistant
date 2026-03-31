# AI 公司助手 - 需求与技术方案

## 1. 项目概述

一个基于 RAG（检索增强生成）技术的公司内部 AI 问答助手。员工可以通过 Web 界面提问，系统会优先从公司内部资料中检索答案，若公司资料未涉及则结合劳动法等法律法规给出建议。

## 2. 功能需求

### 2.1 核心功能

- **智能问答**：用户输入问题，系统基于 RAG 技术检索公司资料并生成回答
- **流式输出**：SSE (Server-Sent Events) 实现打字机效果
- **来源标注**：回答标注信息来源（公司资料 / 法律参考 / 综合参考）
- **文档索引管理**：支持重建索引、查看索引状态

### 2.2 回答优先级

1. **最高优先级**：公司内部资料（`uploads/` 文件夹下的文档）
2. **次优先级**：中国劳动法、劳动合同法等相关法律法规（LLM 内置知识）
3. **兜底**：诚实告知无法回答

### 2.3 支持的文件格式

| 格式                                         | 解析方式             | 依赖库         |
| -------------------------------------------- | -------------------- | -------------- |
| `.pdf`                                       | LangChain PDFLoader  | `pdf-parse`    |
| `.docx`                                      | LangChain DocxLoader | `mammoth`      |
| `.xlsx` / `.xls`                             | 自定义 Excel 加载器  | `xlsx`         |
| `.csv`                                       | LangChain CSVLoader  | 内置           |
| `.pptx`                                      | LangChain PPTXLoader | 内置           |
| `.txt` / `.md` / `.json`                     | LangChain TextLoader | 内置           |
| `.png` / `.jpg` / `.jpeg` / `.webp` / `.bmp` | OCR 文字识别         | `tesseract.js` |

### 2.4 非功能需求

- 无文件上传功能（资料手动放入 `uploads/` 文件夹）
- 前端设计独特、现代感强
- 使用 OpenRouter 对接 AI 服务

## 3. 技术架构

### 3.1 技术栈

| 层级      | 技术                                                                |
| --------- | ------------------------------------------------------------------- |
| 前端      | Vue 3 + TypeScript + Vite + Ant Design Vue                          |
| 后端      | Node.js + Express + TypeScript                                      |
| RAG 框架  | LangChain.js (v1.x)                                                 |
| LLM       | OpenRouter API（兼容 OpenAI 格式）                                  |
| Embedding | 本地 `@huggingface/transformers`（默认）/ OpenAI Embeddings（可选） |
| 向量存储  | 自定义纯 JS 向量库（JSON 持久化）                                   |

### 3.2 项目结构

```
ai-company-assistant/
├── docs/
│   └── design.md               # 本文档
├── client/                      # 前端 Vue3 项目
│   ├── src/
│   │   ├── components/
│   │   │   ├── ChatWindow.vue   # 对话窗口
│   │   │   ├── MessageBubble.vue # 消息气泡
│   │   │   └── SourceTag.vue    # 来源标签
│   │   ├── views/
│   │   │   └── Home.vue         # 主页面
│   │   ├── services/
│   │   │   └── api.ts           # API 调用
│   │   ├── types/
│   │   │   └── index.ts         # 类型定义
│   │   ├── App.vue
│   │   ├── main.ts
│   │   └── style.css
│   ├── index.html
│   ├── vite.config.ts
│   └── package.json
├── server/                      # 后端 Express 项目
│   ├── src/
│   │   ├── routes/
│   │   │   ├── chat.ts          # 问答接口 (SSE)
│   │   │   └── documents.ts     # 文档管理接口
│   │   ├── services/
│   │   │   ├── ragService.ts    # RAG 核心服务
│   │   │   ├── documentLoader.ts # 多格式文档加载
│   │   │   ├── vectorStore.ts   # 向量存储与检索
│   │   │   └── embeddingService.ts # Embedding 服务
│   │   ├── config.ts            # 配置
│   │   └── index.ts             # 入口
│   ├── tsconfig.json
│   └── package.json
├── uploads/                     # 公司资料（手动放入）
├── vector_store/                # 向量索引持久化
├── .env                         # 环境变量（不入库）
└── .env.example                 # 环境变量模板
```

## 4. RAG 管线设计

### 4.1 索引阶段（启动 / 手动触发）

```
uploads/ 文件
    ↓
多格式文档解析（PDF/DOCX/XLSX/CSV/PPTX/TXT/MD/图片OCR）
    ↓
文本提取 → RecursiveCharacterTextSplitter 分块
    · chunkSize: 500 字符
    · chunkOverlap: 100 字符
    ↓
Embedding 向量化（本地 HuggingFace 模型 / OpenAI API）
    · 默认模型: Xenova/bge-small-zh-v1.5（384 维，中文优化）
    ↓
存入自定义向量库 → JSON 持久化到 vector_store/
```

### 4.2 查询阶段（用户提问时）

```
用户问题
    ↓
Embedding 向量化
    ↓
余弦相似度检索 Top-K（默认 K=5）
    ↓
根据相似度得分判断来源类型：
    · > 0.6: 公司资料优先
    · 0.4 ~ 0.6: 综合参考
    · < 0.4: 法律参考
    ↓
组装 System Prompt + 检索上下文 + 用户问题
    ↓
OpenRouter LLM 流式生成
    ↓
SSE 推送到前端 → 打字机效果展示
```

### 4.3 System Prompt 设计

```
你是一家公司的内部 AI 助手，专门为员工解答关于公司政策、规章制度以及相关法律法规的问题。

## 回答原则
1. **公司资料优先**：如果提供的公司资料中有明确的规定或说明，必须以公司资料为准进行回答
2. **法律补充**：如果公司资料未涉及用户的问题，则结合中国劳动法、劳动合同法等相关法律法规给出专业建议
3. **综合参考**：如果问题同时涉及公司规定和法律规定，先引用公司规定，再补充法律说明
4. **诚实告知**：如果既无公司资料也无法确定法律依据，请诚实告知

## 公司资料
{context}

请用中文回答，语言专业但亲切。回答要有条理，必要时使用列表或分点说明。
```

## 5. API 设计

### 5.1 问答接口

```
POST /api/chat
Content-Type: application/json

Request Body:
{
  "question": "年假有多少天？"
}

Response: SSE Stream
data: {"type":"metadata","sourceType":"company","documentCount":3}
data: {"type":"content","content":"根据"}
data: {"type":"content","content":"公司规定"}
data: {"type":"content","content":"..."}
data: {"type":"done"}
```

### 5.2 重建索引

```
POST /api/documents/reindex

Response:
{
  "success": true,
  "fileCount": 15,
  "chunkCount": 127
}
```

### 5.3 索引状态

```
GET /api/documents/status

Response:
{
  "indexed": true,
  "fileCount": 15,
  "chunkCount": 127,
  "lastIndexTime": "2026-03-31T10:00:00Z"
}
```

## 6. 前端设计

### 6.1 设计风格

- **整体风格**：深色渐变 + 玻璃拟态（Glassmorphism）
- **背景**：深空渐变（#0a0a1a → #1a1040 → #0f2027）+ 缓慢流动动画
- **主色调**：青色 #00d4aa（主要操作）、紫色 #7c5cbf（次要）
- **卡片/面板**：半透明毛玻璃效果 `rgba(255,255,255,0.05)` + `backdrop-filter: blur(20px)`

### 6.2 页面布局

```
┌────────────────────────────────────────────────────────┐
│ [侧边栏 280px]     │  [主对话区]                       │
│                     │                                   │
│  🤖 AI 公司助手     │   欢迎消息                        │
│  ───────────        │                                   │
│                     │      [用户消息]  ────→             │
│  📄 文档状态         │                                   │
│  已索引: 15 文件     │  ←────  [AI 回复]                 │
│  文本块: 127         │          📌 来源: 公司资料        │
│                     │                                   │
│  ───────────        │                                   │
│  🔄 重建索引         │  ┌──────────────────────────┐    │
│                     │  │ 💬 输入您的问题... [发送] │    │
│                     │  └──────────────────────────┘    │
└────────────────────────────────────────────────────────┘
```

### 6.3 交互细节

- 消息流式输出（打字机效果）
- 用户消息：右对齐，青色渐变背景
- AI 消息：左对齐，毛玻璃背景 + Markdown 渲染
- 来源标签：动态颜色（公司资料=青色，法律参考=琥珀色，综合=紫色）
- 平滑滚动到最新消息

## 7. 环境配置

### 7.1 环境变量

```env
# OpenRouter 配置
OPENROUTER_API_KEY=your_key       # 必填
OPENROUTER_MODEL=google/gemini-2.5-flash  # 可选，默认模型

# Embedding 配置
EMBEDDING_PROVIDER=local           # 'local' (免费) 或 'openai' (付费但更好)
EMBEDDING_MODEL=Xenova/bge-small-zh-v1.5  # 本地模型名
OPENAI_API_KEY=                    # 仅 EMBEDDING_PROVIDER=openai 时需要

# 服务器配置
PORT=3000

# RAG 配置
CHUNK_SIZE=500
CHUNK_OVERLAP=100
RETRIEVAL_K=5
SIMILARITY_THRESHOLD=0.5
```

### 7.2 OpenRouter 对接（基于最新官方文档 2026.03）

```typescript
// 使用 @langchain/openai 的 ChatOpenAI，兼容 OpenRouter
import { ChatOpenAI } from "@langchain/openai";

const llm = new ChatOpenAI({
  model: "google/gemini-2.5-flash",
  streaming: true,
  streamUsage: false, // 重要：第三方代理需关闭此选项
  configuration: {
    baseURL: "https://openrouter.ai/api/v1",
    defaultHeaders: {
      "HTTP-Referer": "http://localhost:5173",
      "X-Title": "AI Company Assistant",
    },
  },
  apiKey: process.env.OPENROUTER_API_KEY,
});
```

### 7.3 推荐模型（OpenRouter 2026.03）

| 模型                        | 适用场景       | 价格 |
| --------------------------- | -------------- | ---- |
| `google/gemini-2.5-flash`   | 通用、高性价比 | 极低 |
| `deepseek/deepseek-chat`    | 中文优化       | 极低 |
| `openai/gpt-4o-mini`        | 轻量任务       | 低   |
| `anthropic/claude-sonnet-4` | 复杂分析       | 中   |

## 8. 开发计划

### Phase 1：后端开发

1. 项目初始化（Express + TypeScript）
2. 实现文档加载器（多格式支持）
3. 实现 Embedding 服务（本地 + OpenAI）
4. 实现向量存储（自定义纯 JS + JSON 持久化）
5. 实现 RAG 服务（检索 + 生成）
6. 实现 API 路由（SSE 流式 + 文档管理）

### Phase 2：前端开发

1. Vue3 + Vite + Ant Design 项目初始化
2. 页面布局（深色玻璃拟态主题）
3. 对话组件（消息列表 + 输入框）
4. SSE 流式接收 + 打字机效果
5. 来源标签 + Markdown 渲染

### Phase 3：联调测试

1. 前后端联调
2. 上传测试文档，验证 RAG 效果
3. 流式输出测试
4. 边缘场景处理

### Phase 4：Agent Skills（网页版验证通过后）

- 待定

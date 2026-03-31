import { ChatOpenAI } from "@langchain/openai";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { config } from "../config.js";
import { getEmbeddings } from "./embeddingService.js";
import { SimpleVectorStore } from "./vectorStore.js";
import { loadAllDocuments } from "./documentLoader.js";
import fs from "fs";

function debugLog(msg: string) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  fs.appendFileSync("debug.log", line);
  console.log(msg);
}

let vectorStore: SimpleVectorStore;
let llm: ChatOpenAI;
let initialized = false;

const SYSTEM_PROMPT = `你是一家公司的内部 AI 助手，专门为员工解答关于公司政策、规章制度以及相关法律法规的问题。

## 回答原则
1. **公司资料优先**：如果提供的公司资料中有明确的规定或说明，必须以公司资料为准进行回答
2. **法律补充**：如果公司资料未涉及用户的问题，则结合中国劳动法、劳动合同法等相关法律法规给出专业建议
3. **综合参考**：如果问题同时涉及公司规定和法律规定，先引用公司规定，再补充法律说明
4. **诚实告知**：如果既无公司资料也无法确定法律依据，请诚实告知用户你不确定，建议咨询人事部门或法律顾问

## 回答要求
- 使用中文回答，语言专业但亲切
- 回答要有条理，必要时使用列表或分点说明
- 引用公司资料时，说明具体来源文件
- 涉及法律时，引用具体法律条文名称`;

export async function initializeRAG(): Promise<void> {
  if (!config.openRouterApiKey) {
    throw new Error("OPENROUTER_API_KEY 未设置，请在 .env 文件中配置");
  }

  // 初始化 LLM
  llm = new ChatOpenAI({
    model: config.openRouterModel,
    maxTokens: 4096,
    streaming: true,
    streamUsage: false,
    timeout: 60000,
    configuration: {
      baseURL: "https://openrouter.ai/api/v1",
      defaultHeaders: {
        "HTTP-Referer": "http://localhost:5173",
        "X-Title": "AI Company Assistant",
      },
    },
    apiKey: config.openRouterApiKey,
  });

  // 初始化 Embedding
  const embeddings = await getEmbeddings();

  // 初始化向量库
  vectorStore = new SimpleVectorStore(embeddings, config.vectorStoreDir);

  // 尝试加载已有索引
  const loaded = await vectorStore.load();
  if (!loaded) {
    console.log("[RAG] 未找到已有索引，尝试构建...");
    await reindex();
  }

  initialized = true;
  console.log("[RAG] 初始化完成");
}

export async function reindex(): Promise<{
  fileCount: number;
  chunkCount: number;
}> {
  const embeddings = await getEmbeddings();
  vectorStore = new SimpleVectorStore(embeddings, config.vectorStoreDir);

  // 删除旧数据
  vectorStore.clear();
  await vectorStore.save();
  console.log("[RAG] 已清除旧索引数据");

  // 加载文档
  const docs = await loadAllDocuments(config.uploadsDir);

  if (docs.length === 0) {
    console.log("[RAG] uploads/ 文件夹为空，跳过索引构建");
    vectorStore.setFileCount(0);
    vectorStore.setLastIndexTime(new Date().toISOString());
    await vectorStore.save();
    return { fileCount: 0, chunkCount: 0 };
  }

  // 统计文件数
  const uniqueFiles = new Set(docs.map((d) => d.metadata.source));

  // 文本分块
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: config.chunkSize,
    chunkOverlap: config.chunkOverlap,
  });
  const chunks = await splitter.splitDocuments(docs);
  console.log(`[RAG] 文本分块完成: ${chunks.length} 块`);

  // 向量化 + 存储
  await vectorStore.addDocuments(chunks);
  vectorStore.setFileCount(uniqueFiles.size);
  vectorStore.setLastIndexTime(new Date().toISOString());
  await vectorStore.save();

  console.log(
    `[RAG] 索引构建完成: ${uniqueFiles.size} 文件, ${chunks.length} 块`,
  );
  return { fileCount: uniqueFiles.size, chunkCount: chunks.length };
}

function determineSourceType(
  results: [any, number][],
): "company" | "legal" | "mixed" {
  if (results.length === 0) return "legal";
  const bestScore = results[0][1];
  if (bestScore > 0.6) return "company";
  if (bestScore > 0.4) return "mixed";
  return "legal";
}

export async function* chat(question: string): AsyncGenerator<{
  type: "metadata" | "content" | "done" | "error";
  [key: string]: any;
}> {
  debugLog(`[Chat] 收到问题: ${question}`);

  if (!initialized) {
    yield { type: "error", message: "RAG 服务尚未初始化" };
    return;
  }

  // 检索相关文档
  debugLog("[Chat] 开始检索相关文档...");
  const results = await vectorStore.similaritySearchWithScore(
    question,
    config.retrievalK,
  );
  debugLog(`[Chat] 检索完成，找到 ${results.length} 条结果`);

  // 判断来源类型
  const sourceType = determineSourceType(results);
  debugLog(`[Chat] 来源类型: ${sourceType}`);

  // 构建上下文
  let contextSection = "";
  if (results.length > 0 && results[0][1] > 0.3) {
    const contextParts = results
      .filter(([, score]) => score > 0.3)
      .map(
        ([doc, score]) =>
          `【文件: ${doc.metadata.source}】(相关度: ${(score * 100).toFixed(1)}%)\n${doc.pageContent}`,
      );
    contextSection = contextParts.join("\n\n---\n\n");
  }

  // 构建消息
  let systemContent = SYSTEM_PROMPT;
  if (contextSection) {
    systemContent += `\n\n## 以下是检索到的公司资料\n\n${contextSection}`;
  } else {
    systemContent +=
      "\n\n## 注意\n当前没有检索到相关的公司资料，请基于你对中国劳动法等相关法律法规的知识来回答。";
  }

  debugLog("[Chat] 准备 yield metadata...");

  // 发送元数据
  yield {
    type: "metadata",
    sourceType,
    documentCount: results.filter(([, s]) => s > 0.3).length,
  };

  debugLog("[Chat] metadata 已 yield，开始调用 LLM...");
  debugLog(`[Chat] 模型: ${config.openRouterModel}`);

  // 流式生成
  try {
    debugLog("[Chat] 调用 llm.stream()...");
    const stream = await llm.stream([
      { role: "system", content: systemContent },
      { role: "user", content: question },
    ]);
    debugLog("[Chat] LLM stream 已建立");

    for await (const chunk of stream) {
      const content = typeof chunk.content === "string" ? chunk.content : "";
      if (content) {
        yield { type: "content", content };
      }
    }
    debugLog("[Chat] LLM stream 完成");
  } catch (error: any) {
    debugLog(`[Chat] LLM 错误: ${error.message}`);
    yield { type: "error", message: `AI 生成失败: ${error.message}` };
    return;
  }

  yield { type: "done" };
  debugLog("[Chat] 回答完成");
}

export function getStatus() {
  return {
    indexed: initialized,
    fileCount: vectorStore?.getFileCount() ?? 0,
    chunkCount: vectorStore?.getChunkCount() ?? 0,
    lastIndexTime: vectorStore?.getLastIndexTime() ?? null,
  };
}

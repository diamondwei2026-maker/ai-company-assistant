import "./env.js";
import express from "express";
import cors from "cors";
import { chatRouter } from "./routes/chat.js";
import { documentsRouter } from "./routes/documents.js";
import { initializeRAG } from "./services/ragService.js";

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(express.json({ limit: "1mb" }));

// 路由
app.use("/api/chat", chatRouter);
app.use("/api/documents", documentsRouter);

// 健康检查
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// 启动
async function start() {
  try {
    console.log("═══════════════════════════════════════");
    console.log("  AI 公司助手 - 后端服务启动中...");
    console.log("═══════════════════════════════════════");

    await initializeRAG();

    app.listen(PORT, () => {
      console.log(`\n✓ 服务已启动: http://localhost:${PORT}`);
      console.log(`  - 问答接口: POST /api/chat`);
      console.log(`  - 文档状态: GET  /api/documents/status`);
      console.log(`  - 重建索引: POST /api/documents/reindex\n`);
    });
  } catch (error: any) {
    console.error("启动失败:", error.message);
    process.exit(1);
  }
}

start();

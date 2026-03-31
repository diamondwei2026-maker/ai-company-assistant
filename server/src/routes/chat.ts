import { Router, type Request, type Response } from "express";
import { chat } from "../services/ragService.js";
import fs from "fs";

function debugLog(msg: string) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  fs.appendFileSync("debug.log", line);
}

export const chatRouter = Router();

chatRouter.post("/", async (req: Request, res: Response) => {
  const { question } = req.body;
  debugLog(`[Route] 收到请求: ${question}`);

  if (
    !question ||
    typeof question !== "string" ||
    question.trim().length === 0
  ) {
    res.status(400).json({ error: "请输入问题" });
    return;
  }

  if (question.length > 2000) {
    res.status(400).json({ error: "问题长度不能超过 2000 字" });
    return;
  }

  // SSE Headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  // Handle client disconnect
  let closed = false;
  res.on("close", () => {
    debugLog("[Route] 客户端断开连接");
    closed = true;
  });

  try {
    debugLog("[Route] 开始消费 chat generator...");
    for await (const event of chat(question.trim())) {
      if (closed) {
        debugLog("[Route] 连接已关闭，退出");
        break;
      }
      debugLog(`[Route] 写入事件: ${event.type}`);
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }
    debugLog("[Route] generator 消费完成");
  } catch (error: any) {
    debugLog(`[Route] 错误: ${error.message}`);
    if (!closed) {
      res.write(
        `data: ${JSON.stringify({ type: "error", message: error.message })}\n\n`,
      );
    }
  } finally {
    if (!closed) {
      res.end();
    }
    debugLog("[Route] 请求处理结束");
  }
});

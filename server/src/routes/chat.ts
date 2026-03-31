import { Router, type Request, type Response } from "express";
import { chat } from "../services/ragService.js";

export const chatRouter = Router();

chatRouter.post("/", async (req: Request, res: Response) => {
  const { question } = req.body;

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

  // Handle client disconnect
  let closed = false;
  req.on("close", () => {
    closed = true;
  });

  try {
    for await (const event of chat(question.trim())) {
      if (closed) break;
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }
  } catch (error: any) {
    if (!closed) {
      res.write(
        `data: ${JSON.stringify({ type: "error", message: error.message })}\n\n`,
      );
    }
  } finally {
    if (!closed) {
      res.end();
    }
  }
});

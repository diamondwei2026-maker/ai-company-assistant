import { Router, type Request, type Response } from "express";
import { reindex, getStatus } from "../services/ragService.js";

export const documentsRouter = Router();

let reindexing = false;

documentsRouter.post("/reindex", async (_req: Request, res: Response) => {
  if (reindexing) {
    res.status(409).json({ error: "正在重建索引，请稍后再试" });
    return;
  }

  reindexing = true;
  try {
    const result = await reindex();
    res.json({ success: true, ...result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  } finally {
    reindexing = false;
  }
});

documentsRouter.get("/status", (_req: Request, res: Response) => {
  const status = getStatus();
  res.json(status);
});

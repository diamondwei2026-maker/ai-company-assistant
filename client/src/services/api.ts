import type { DocumentStatus, SSEEvent } from "../types";

const API_BASE = "/api";

export async function fetchDocumentStatus(): Promise<DocumentStatus> {
  const res = await fetch(`${API_BASE}/documents/status`);
  if (!res.ok) throw new Error("获取文档状态失败");
  return res.json();
}

export async function triggerReindex(): Promise<{
  success: boolean;
  fileCount: number;
  chunkCount: number;
}> {
  const res = await fetch(`${API_BASE}/documents/reindex`, { method: "POST" });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || "重建索引失败");
  }
  return res.json();
}

export async function sendChat(
  question: string,
  onEvent: (event: SSEEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
    signal,
  });

  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || "请求失败");
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error("无法读取响应流");

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith("data: ")) continue;
      const data = trimmed.slice(6);
      if (data === "[DONE]") return;

      try {
        const event: SSEEvent = JSON.parse(data);
        onEvent(event);
      } catch {
        // skip malformed events
      }
    }
  }
}

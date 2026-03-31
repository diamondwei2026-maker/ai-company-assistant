export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sourceType?: "company" | "legal" | "mixed";
  documentCount?: number;
  loading?: boolean;
}

export interface DocumentStatus {
  indexed: boolean;
  fileCount: number;
  chunkCount: number;
  lastIndexTime: string | null;
}

export interface SSEEvent {
  type: "metadata" | "content" | "done" | "error";
  content?: string;
  sourceType?: "company" | "legal" | "mixed";
  documentCount?: number;
  message?: string;
}

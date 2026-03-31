import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const config = {
  port: parseInt(process.env.PORT || "3000"),

  // OpenRouter
  openRouterApiKey: process.env.OPENROUTER_API_KEY || "",
  openRouterModel: process.env.OPENROUTER_MODEL || "google/gemini-2.5-flash",

  // Embedding
  embeddingProvider: (process.env.EMBEDDING_PROVIDER || "local") as
    | "local"
    | "openai",
  embeddingModel: process.env.EMBEDDING_MODEL || "Xenova/bge-small-zh-v1.5",
  openaiApiKey: process.env.OPENAI_API_KEY || "",

  // Paths
  uploadsDir: path.resolve(__dirname, "../../uploads"),
  vectorStoreDir: path.resolve(__dirname, "../../vector_store"),

  // RAG
  chunkSize: parseInt(process.env.CHUNK_SIZE || "500"),
  chunkOverlap: parseInt(process.env.CHUNK_OVERLAP || "100"),
  retrievalK: parseInt(process.env.RETRIEVAL_K || "5"),
  similarityThreshold: parseFloat(process.env.SIMILARITY_THRESHOLD || "0.5"),
};

import { VectorStore } from "@langchain/core/vectorstores";
import type { EmbeddingsInterface } from "@langchain/core/embeddings";
import { Document } from "@langchain/core/documents";
import fs from "fs/promises";
import path from "path";

interface StoredVector {
  embedding: number[];
  pageContent: string;
  metadata: Record<string, any>;
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  return denominator === 0 ? 0 : dot / denominator;
}

export class SimpleVectorStore extends VectorStore {
  private vectors: { embedding: number[]; document: Document }[] = [];
  private storePath: string;
  private fileCount: number = 0;
  private lastIndexTime: string | null = null;

  _vectorstoreType(): string {
    return "simple";
  }

  constructor(embeddings: EmbeddingsInterface, storePath: string) {
    super(embeddings, {});
    this.storePath = storePath;
  }

  async addVectors(vectors: number[][], documents: Document[]): Promise<void> {
    for (let i = 0; i < vectors.length; i++) {
      this.vectors.push({ embedding: vectors[i], document: documents[i] });
    }
  }

  async addDocuments(documents: Document[]): Promise<void> {
    const texts = documents.map((d) => d.pageContent);
    const batchSize = 32;
    const allVectors: number[][] = [];

    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);
      const vectors = await this.embeddings.embedDocuments(batch);
      allVectors.push(...vectors);
      console.log(
        `[向量化] 进度: ${Math.min(i + batchSize, texts.length)}/${texts.length}`,
      );
    }

    await this.addVectors(allVectors, documents);
  }

  async similaritySearchVectorWithScore(
    query: number[],
    k: number,
  ): Promise<[Document, number][]> {
    if (this.vectors.length === 0) return [];

    const scored = this.vectors.map((v) => ({
      document: v.document,
      score: cosineSimilarity(query, v.embedding),
    }));

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, k).map((s) => [s.document, s.score]);
  }

  async save(): Promise<void> {
    await fs.mkdir(this.storePath, { recursive: true });

    const data: StoredVector[] = this.vectors.map((v) => ({
      embedding: v.embedding,
      pageContent: v.document.pageContent,
      metadata: v.document.metadata,
    }));

    const meta = {
      vectorCount: data.length,
      fileCount: this.fileCount,
      lastIndexTime: this.lastIndexTime,
      dimension: data.length > 0 ? data[0].embedding.length : 0,
    };

    await fs.writeFile(
      path.join(this.storePath, "vectors.json"),
      JSON.stringify(data),
    );
    await fs.writeFile(
      path.join(this.storePath, "meta.json"),
      JSON.stringify(meta, null, 2),
    );

    console.log(`[向量库] 已保存 ${data.length} 个向量`);
  }

  async load(): Promise<boolean> {
    const vectorsPath = path.join(this.storePath, "vectors.json");
    const metaPath = path.join(this.storePath, "meta.json");

    try {
      await fs.access(vectorsPath);
    } catch {
      return false;
    }

    try {
      const raw = await fs.readFile(vectorsPath, "utf-8");
      const data: StoredVector[] = JSON.parse(raw);

      this.vectors = data.map((item) => ({
        embedding: item.embedding,
        document: new Document({
          pageContent: item.pageContent,
          metadata: item.metadata,
        }),
      }));

      try {
        const metaRaw = await fs.readFile(metaPath, "utf-8");
        const meta = JSON.parse(metaRaw);
        this.fileCount = meta.fileCount || 0;
        this.lastIndexTime = meta.lastIndexTime || null;
      } catch {
        // meta file optional
      }

      console.log(`[向量库] 已加载 ${this.vectors.length} 个向量`);
      return true;
    } catch (error: any) {
      console.warn(`[向量库] 加载失败: ${error.message}`);
      return false;
    }
  }

  clear(): void {
    this.vectors = [];
  }

  getChunkCount(): number {
    return this.vectors.length;
  }

  getFileCount(): number {
    return this.fileCount;
  }

  setFileCount(count: number): void {
    this.fileCount = count;
  }

  getLastIndexTime(): string | null {
    return this.lastIndexTime;
  }

  setLastIndexTime(time: string): void {
    this.lastIndexTime = time;
  }
}

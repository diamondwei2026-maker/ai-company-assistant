import { Embeddings, type EmbeddingsParams } from "@langchain/core/embeddings";
import { OpenAIEmbeddings } from "@langchain/openai";
import { config } from "../config.js";

class LocalEmbeddings extends Embeddings {
  private modelName: string;
  private extractor: any = null;

  constructor(modelName: string, params?: EmbeddingsParams) {
    super(params ?? {});
    this.modelName = modelName;
  }

  private async getExtractor() {
    if (!this.extractor) {
      console.log(`[Embedding] 加载本地模型: ${this.modelName} ...`);
      const { pipeline } = await import("@huggingface/transformers");
      this.extractor = await pipeline("feature-extraction", this.modelName, {
        dtype: "fp32",
      });
      console.log("[Embedding] 模型加载完成");
    }
    return this.extractor;
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    const extractor = await this.getExtractor();
    const results: number[][] = [];
    for (let i = 0; i < texts.length; i++) {
      const output = await extractor(texts[i], {
        pooling: "mean",
        normalize: true,
      });
      const embedding = output.tolist
        ? output.tolist()[0]
        : Array.from(output.data);
      results.push(embedding);
      if ((i + 1) % 50 === 0) {
        console.log(`[Embedding] 进度: ${i + 1}/${texts.length}`);
      }
    }
    return results;
  }

  async embedQuery(text: string): Promise<number[]> {
    const [result] = await this.embedDocuments([text]);
    return result;
  }
}

export async function getEmbeddings(): Promise<Embeddings> {
  if (config.embeddingProvider === "openai") {
    console.log("[Embedding] 使用 OpenAI Embeddings");
    return new OpenAIEmbeddings({
      model: config.embeddingModel || "text-embedding-3-small",
      apiKey: config.openaiApiKey,
    });
  }

  console.log("[Embedding] 使用本地 HuggingFace 模型");
  return new LocalEmbeddings(config.embeddingModel);
}

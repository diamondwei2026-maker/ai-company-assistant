import { Document } from "@langchain/core/documents";
import path from "path";
import fs from "fs/promises";

export async function loadAllDocuments(directory: string): Promise<Document[]> {
  const files = await getFilesRecursively(directory);
  const allDocs: Document[] = [];

  for (const file of files) {
    if (path.basename(file).startsWith(".")) continue;

    try {
      const docs = await loadDocument(file);
      if (docs.length > 0) {
        allDocs.push(...docs);
        console.log(
          `[文档] 已加载: ${path.basename(file)} (${docs.length} 段)`,
        );
      }
    } catch (error: any) {
      console.warn(`[文档] 加载失败 ${path.basename(file)}: ${error.message}`);
    }
  }

  console.log(
    `[文档] 总计加载 ${files.length} 个文件, ${allDocs.length} 段文本`,
  );
  return allDocs;
}

async function getFilesRecursively(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await getFilesRecursively(fullPath)));
    } else {
      files.push(fullPath);
    }
  }

  return files;
}

async function loadDocument(filePath: string): Promise<Document[]> {
  const ext = path.extname(filePath).toLowerCase();
  const source = path.relative(process.cwd(), filePath).replace(/\\/g, "/");

  switch (ext) {
    case ".pdf":
      return loadPDF(filePath, source);
    case ".docx":
      return loadDocx(filePath, source);
    case ".xlsx":
    case ".xls":
      return loadExcel(filePath, source);
    case ".csv":
      return loadCSV(filePath, source);
    case ".pptx":
      return loadPPTX(filePath, source);
    case ".txt":
    case ".md":
      return loadText(filePath, source);
    case ".json":
      return loadJSON(filePath, source);
    case ".png":
    case ".jpg":
    case ".jpeg":
    case ".bmp":
    case ".webp":
      return loadImage(filePath, source);
    default:
      return [];
  }
}

async function loadPDF(filePath: string, source: string): Promise<Document[]> {
  const { PDFLoader } =
    await import("@langchain/community/document_loaders/fs/pdf");
  const loader = new PDFLoader(filePath, { splitPages: true });
  const docs = await loader.load();
  return docs.map(
    (doc) =>
      new Document({
        pageContent: doc.pageContent,
        metadata: { ...doc.metadata, source },
      }),
  );
}

async function loadDocx(filePath: string, source: string): Promise<Document[]> {
  const { DocxLoader } =
    await import("@langchain/community/document_loaders/fs/docx");
  const loader = new DocxLoader(filePath);
  const docs = await loader.load();
  return docs.map(
    (doc) =>
      new Document({
        pageContent: doc.pageContent,
        metadata: { ...doc.metadata, source },
      }),
  );
}

async function loadExcel(
  filePath: string,
  source: string,
): Promise<Document[]> {
  const XLSX = await import("xlsx");
  const buffer = await fs.readFile(filePath);
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const docs: Document[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const csv = XLSX.utils.sheet_to_csv(sheet);
    if (csv.trim()) {
      docs.push(
        new Document({
          pageContent: csv,
          metadata: { source, sheet: sheetName },
        }),
      );
    }
  }

  return docs;
}

async function loadCSV(filePath: string, source: string): Promise<Document[]> {
  const { CSVLoader } =
    await import("@langchain/community/document_loaders/fs/csv");
  const loader = new CSVLoader(filePath);
  const docs = await loader.load();
  return docs.map(
    (doc) =>
      new Document({
        pageContent: doc.pageContent,
        metadata: { ...doc.metadata, source },
      }),
  );
}

async function loadPPTX(filePath: string, source: string): Promise<Document[]> {
  const { PPTXLoader } =
    await import("@langchain/community/document_loaders/fs/pptx");
  const loader = new PPTXLoader(filePath);
  const docs = await loader.load();
  return docs.map(
    (doc) =>
      new Document({
        pageContent: doc.pageContent,
        metadata: { ...doc.metadata, source },
      }),
  );
}

async function loadText(filePath: string, source: string): Promise<Document[]> {
  const content = await fs.readFile(filePath, "utf-8");
  if (!content.trim()) return [];
  return [new Document({ pageContent: content, metadata: { source } })];
}

async function loadJSON(filePath: string, source: string): Promise<Document[]> {
  const content = await fs.readFile(filePath, "utf-8");
  const parsed = JSON.parse(content);
  const text =
    typeof parsed === "string" ? parsed : JSON.stringify(parsed, null, 2);
  if (!text.trim()) return [];
  return [new Document({ pageContent: text, metadata: { source } })];
}

async function loadImage(
  filePath: string,
  source: string,
): Promise<Document[]> {
  try {
    const Tesseract = await import("tesseract.js");
    console.log(`[OCR] 识别图片: ${path.basename(filePath)} ...`);
    const {
      data: { text },
    } = await Tesseract.recognize(filePath, "chi_sim+eng");
    if (text.trim()) {
      return [
        new Document({ pageContent: text, metadata: { source, type: "ocr" } }),
      ];
    }
    return [];
  } catch (error: any) {
    console.warn(`[OCR] 图片识别失败: ${error.message}`);
    return [];
  }
}

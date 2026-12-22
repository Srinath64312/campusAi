import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type {
  ChatResponse,
  ConversationDetail,
  ConversationSummary,
  DocumentItem,
} from "./types";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const API_BASE = "/api";
const CUSTOM_DOCS_KEY = "campusrule_custom_docs_v1";
const CUSTOM_CHUNKS_KEY = "campusrule_custom_chunks_v1";

interface CustomChunk {
  id: string;
  doc_id: string;
  doc_name: string;
  text: string;
  metadata: {
    section_name: string;
    page_number: number;
    pdf_page: number;
    content_type: "text";
  };
}

const pdfBlobUrls = new Map<string, string>();

function readCustomDocs(): DocumentItem[] {
  try {
    return JSON.parse(localStorage.getItem(CUSTOM_DOCS_KEY) || "[]");
  } catch {
    return [];
  }
}

function readCustomChunks(): CustomChunk[] {
  try {
    return JSON.parse(localStorage.getItem(CUSTOM_CHUNKS_KEY) || "[]");
  } catch {
    return [];
  }
}

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) message = String(data.detail);
    } catch {
      // ignore parse errors
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export async function fetchDocuments(): Promise<DocumentItem[]> {
  const res = await fetch(`${API_BASE}/documents`);
  const serverDocs = await handleJson<DocumentItem[]>(res);
  const customDocs = readCustomDocs();
  return [...serverDocs, ...customDocs];
}

export async function uploadPdf(file: File): Promise<DocumentItem> {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer.slice(0) }).promise;
  const docId = `upload-${Date.now()}`;
  const docName = file.name.replace(/\.pdf$/i, "");
  const newChunks: CustomChunk[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    if (!pageText) continue;
    // Match printed header page number (e.g. "Y25: B.Tech. - ... 5") when present
    const headerMatch = pageText.slice(0, 120).match(/\b(\d{1,2})\b(?=\s+[A-Z])/);
    const printedPage = headerMatch ? Number(headerMatch[1]) : pageNum;
    const step = 800;
    let part = 1;
    for (let i = 0; i < pageText.length; i += step) {
      const slice = pageText.slice(i, i + 900).trim();
      if (!slice) continue;
      newChunks.push({
        id: `${docId}_p${pageNum}_c${part++}`,
        doc_id: docId,
        doc_name: file.name,
        text: `[Document: ${file.name} | Page: ${printedPage} (PDF p. ${pageNum})]\n${slice}`,
        metadata: {
          section_name: docName,
          page_number: printedPage,
          pdf_page: pageNum,
          content_type: "text",
        },
      });
    }
  }

  const docItem: DocumentItem = {
    id: docId,
    name: docName,
    filename: file.name,
    page_count: pdf.numPages,
    chunk_count: newChunks.length,
    created_at: new Date().toISOString(),
  };

  pdfBlobUrls.set(docId, URL.createObjectURL(file));
  localStorage.setItem(CUSTOM_DOCS_KEY, JSON.stringify([...readCustomDocs(), docItem]));
  localStorage.setItem(CUSTOM_CHUNKS_KEY, JSON.stringify([...readCustomChunks(), ...newChunks]));
  return docItem;
}

export async function loadSampleHandbook(): Promise<DocumentItem> {
  const res = await fetch(`${API_BASE}/documents/load-sample`, {
    method: "POST",
  });
  return handleJson<DocumentItem>(res);
}

export async function deleteDocument(docId: string): Promise<void> {
  if (docId.startsWith("upload-")) {
    const docs = readCustomDocs().filter((d) => d.id !== docId);
    const chunks = readCustomChunks().filter((c) => c.doc_id !== docId);
    localStorage.setItem(CUSTOM_DOCS_KEY, JSON.stringify(docs));
    localStorage.setItem(CUSTOM_CHUNKS_KEY, JSON.stringify(chunks));
    return;
  }
  const res = await fetch(`${API_BASE}/documents/${encodeURIComponent(docId)}`, {
    method: "DELETE",
  });
  await handleJson<{ deleted: boolean }>(res);
}

export function getDocumentPdfUrl(docId: string): string {
  const localUrl = pdfBlobUrls.get(docId);
  if (localUrl) return localUrl;
  return `${API_BASE}/documents/${encodeURIComponent(docId)}/pdf`;
}

export async function fetchConversations(): Promise<ConversationSummary[]> {
  const res = await fetch(`${API_BASE}/conversations`);
  return handleJson<ConversationSummary[]>(res);
}

export async function fetchConversationDetail(
  conversationId: string
): Promise<ConversationDetail> {
  const res = await fetch(
    `${API_BASE}/conversations/${encodeURIComponent(conversationId)}`
  );
  return handleJson<ConversationDetail>(res);
}

export async function deleteConversation(conversationId: string): Promise<void> {
  const res = await fetch(
    `${API_BASE}/conversations/${encodeURIComponent(conversationId)}`,
    { method: "DELETE" }
  );
  await handleJson<{ deleted: boolean }>(res);
}

export async function sendChatQuery(params: {
  query: string;
  conversation_id?: string | null;
  doc_ids?: string[];
}): Promise<ChatResponse> {
  const customChunks = readCustomChunks();
  const activeCustomChunks = params.doc_ids?.length
    ? customChunks.filter((c) => params.doc_ids!.includes(c.doc_id))
    : customChunks;

  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query: params.query,
      conversation_id: params.conversation_id ?? null,
      doc_ids: params.doc_ids?.length ? params.doc_ids : null,
      custom_chunks: activeCustomChunks,
    }),
  });
  return handleJson<ChatResponse>(res);
}

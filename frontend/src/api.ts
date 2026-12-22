import type {
  ChatResponse,
  ConversationDetail,
  ConversationSummary,
  DocumentItem,
} from "./types";

const API_BASE = "/api";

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
  return handleJson<DocumentItem[]>(res);
}

export async function uploadPdf(file: File): Promise<DocumentItem> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/documents/upload`, {
    method: "POST",
    body: form,
  });
  return handleJson<DocumentItem>(res);
}

export async function loadSampleHandbook(): Promise<DocumentItem> {
  const res = await fetch(`${API_BASE}/documents/load-sample`, {
    method: "POST",
  });
  return handleJson<DocumentItem>(res);
}

export async function deleteDocument(docId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/documents/${encodeURIComponent(docId)}`, {
    method: "DELETE",
  });
  await handleJson<{ deleted: boolean }>(res);
}

export function getDocumentPdfUrl(docId: string): string {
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
  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query: params.query,
      conversation_id: params.conversation_id ?? null,
      doc_ids: params.doc_ids?.length ? params.doc_ids : null,
    }),
  });
  return handleJson<ChatResponse>(res);
}
